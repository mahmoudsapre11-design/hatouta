import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import Shell from './layout/Shell';
import { homeFor, useAuth } from './lib/auth';
import type { Role } from './lib/types';
import { Forgot, Login, Register, Reset } from './pages/Auth';
import Notifications from './pages/Notifications';
import Account from './pages/Account';
import Public from './pages/Public';
import Home from './pages/parent/Home';
import Children from './pages/parent/Children';
import NewStory from './pages/parent/NewStory';
import Requests from './pages/parent/Requests';
import Library from './pages/parent/Library';
import StoryPage from './pages/parent/StoryPage';
import Shop from './pages/parent/Shop';
import Subscriptions from './pages/parent/Subscriptions';
import Gifts from './pages/parent/Gifts';
import Cards from './pages/parent/Cards';
import SchoolPage from './pages/school/School';
import Queue from './pages/staff/Queue';
import Job from './pages/staff/Job';
import Stats from './pages/admin/Stats';
import Users from './pages/admin/Users';
import AdminSchools from './pages/admin/Schools';
import PrintQueue from './pages/admin/PrintQueue';
import Plans from './pages/admin/Plans';

/** Only signed-in users with one of `roles` get through; everybody else is sent where they belong. */
function Guard({ roles }: { roles?: Role[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

const Landing = () => { const { user } = useAuth(); return <Navigate to={user ? homeFor(user.role) : '/login'} replace />; };

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<Forgot />} />
      <Route path="/reset-password" element={<Reset />} />
      <Route path="/shared/:token" element={<Public kind="shared" />} />
      <Route path="/q/:token" element={<Public kind="q" />} />

      <Route element={<Guard />}>
        <Route element={<Shell />}>
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/account" element={<Account />} />

          <Route element={<Guard roles={['parent', 'school_admin']} />}>
            <Route path="/stories/new" element={<NewStory />} />
            <Route path="/stories" element={<Library />} />
            <Route path="/stories/:id" element={<StoryPage />} />
            <Route path="/requests" element={<Requests />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/cards" element={<Cards />} />
          </Route>
          <Route element={<Guard roles={['parent']} />}>
            <Route path="/home" element={<Home />} />
            <Route path="/children" element={<Children />} />
            <Route path="/subscriptions" element={<Subscriptions />} />
            <Route path="/gifts" element={<Gifts />} />
          </Route>
          <Route element={<Guard roles={['school_admin']} />}><Route path="/school" element={<SchoolPage />} /></Route>
          <Route element={<Guard roles={['editor', 'narrator', 'admin']} />}>
            <Route path="/studio" element={<Queue />} />
            <Route path="/studio/:id" element={<Job />} />
          </Route>
          <Route element={<Guard roles={['admin']} />}>
            <Route path="/admin" element={<Stats />} />
            <Route path="/admin/users" element={<Users />} />
            <Route path="/admin/schools" element={<AdminSchools />} />
            <Route path="/admin/print" element={<PrintQueue />} />
            <Route path="/admin/plans" element={<Plans />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Landing />} />
    </Routes>
  );
}
