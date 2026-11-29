import { Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseIntPipe, Post, Query, RawBodyRequest, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createHmac, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAddressDto, CreateOrderDto, OrdersQueryDto, PayOrderDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PARENT, Role.SCHOOL_ADMIN)
export class OrdersController {
  constructor(private orders: OrdersService) {}

  // { items: [{ planId, quantity?, childId? | storyId+addressId | gift }] }
  @ApiOperation({ summary: 'Create an order', description: 'Each item is a plan: a single story, a subscription (`childId`), a printed card (`storyId` + `addressId`), a gift (`gift` object) or a school package. Returns the order in `pending`; pay it with `POST /orders/{id}/pay`.' })
  @ApiBody({
    type: CreateOrderDto,
    examples: {
      single: { summary: 'Single story', value: { items: [{ planId: 1, quantity: 1 }] } },
      subscription: { summary: 'Monthly subscription for a child', value: { items: [{ planId: 3, childId: 1 }] } },
      printCard: { summary: 'Printed QR card for a story', value: { items: [{ planId: 5, storyId: 1, addressId: 1 }] } },
      gift: { summary: 'Gift for someone else', value: { items: [{ planId: 1, quantity: 1, gift: { recipientName: 'Layla’s mum', recipientEmail: 'mum@example.com', message: 'Happy birthday Layla' } }] } },
    },
  })
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(user, dto);
  }

  @ApiOperation({ summary: 'List my orders', description: 'Filter by `status`.' })
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: OrdersQueryDto) {
    return this.orders.list(user.id, q);
  }

  @ApiOperation({ summary: 'Order details' })
  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.get(user.id, id);
  }

  // 10 payment attempts per minute per IP
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Pay an order', description: 'Sandbox gateway that always succeeds (use `simulateFailure: true` to test a declined card; ignored in production). Success grants the credits, starts the subscription, queues the print job or creates the gift cards.' })
  @Post(':id/pay')
  pay(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: PayOrderDto) {
    return this.orders.pay(user, id, dto.simulateFailure === true);
  }

  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel an unpaid order' })
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.cancel(user.id, id);
  }
}

@ApiTags('Shipping addresses')
@ApiBearerAuth()
@Controller('addresses')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PARENT, Role.SCHOOL_ADMIN)
export class AddressesController {
  constructor(private orders: OrdersService) {}

  @ApiOperation({ summary: 'Add a shipping address' })
  @Post() create(@CurrentUser() user: AuthUser, @Body() dto: CreateAddressDto) { return this.orders.createAddress(user.id, dto); }
  @ApiOperation({ summary: 'List my shipping addresses' })
  @Get() list(@CurrentUser() user: AuthUser) { return this.orders.listAddresses(user.id); }
  @ApiOperation({ summary: 'Delete a shipping address' })
  @Delete(':id') remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.orders.removeAddress(user.id, id); }
}

// ------------------------------------------------------------------ gateway webhook
@ApiTags('Payments')
@Controller('payments')
export class PaymentsWebhookController {
  constructor(
    private orders: OrdersService,
    private prisma: PrismaService,
  ) {}

  /**
   * The gateway tells us a payment succeeded (also covers the customer closing the browser mid-checkout).
   * Authenticated by an HMAC-SHA256 signature of the RAW body (header x-signature) with PAYMENT_WEBHOOK_SECRET.
   * Idempotent: a repeated event does nothing.
   */
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: 'Payment gateway webhook', description: 'Signed with HMAC-SHA256 of the **raw body** in the `x-signature` header (secret: `PAYMENT_WEBHOOK_SECRET`). Idempotent: the same event twice changes nothing.' })
  @Post('webhook')
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers('x-signature') signature: string | undefined, @Body() body: { providerRef?: string; idempotencyKey?: string; status?: string }) {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret || !signature || !req.rawBody) throw new UnauthorizedException('Invalid signature');
    const expected = Buffer.from(createHmac('sha256', secret).update(req.rawBody).digest('hex'));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new UnauthorizedException('Invalid signature');

    if (body.status === 'succeeded' && body.idempotencyKey) {
      const payment = await this.prisma.payment.findUnique({ where: { idempotencyKey: body.idempotencyKey }, select: { id: true } });
      if (payment) await this.orders.complete(payment.id, body.providerRef);
    }
    return { received: true };
  }
}
