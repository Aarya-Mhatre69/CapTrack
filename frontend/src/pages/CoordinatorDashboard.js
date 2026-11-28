import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout';
import TeamDetail from '../components/TeamDetail';
import useData from '../hooks/useData';
import Cockpit from './coordinator/Cockpit';
import { Activate, Allocation, Mentors, Teams } from './coordinator/People';
import { Announcements, Audit, Milestones, Phase, ReviewsAndMarks } from './coordinator/Academics';

export default function CoordinatorDashboard() {
  const pending = useData('/coordinator/pending-teams');
  const mentors = useData('/coordinator/mentors');
  const refreshBadges = () => { pending.reload(); mentors.reload(); };

  const nav = [
    { to: '/coordinator', end: true, label: 'Cockpit', icon: 'home' },
    { to: '/coordinator/pending', label: 'Activate teams', icon: 'shield', badge: pending.data?.length },
    { to: '/coordinator/teams', label: 'All teams', icon: 'users' },
    { to: '/coordinator/allocation', label: 'Allocation board', icon: 'shuffle' },
    { to: '/coordinator/mentors', label: 'Mentors', icon: 'user', badge: mentors.data?.filter(m => !m.approved).length },
    { to: '/coordinator/milestones', label: 'Milestones', icon: 'flag' },
    { to: '/coordinator/reviews', label: 'Reviews & marks', icon: 'award' },
    { to: '/coordinator/announcements', label: 'Announcements', icon: 'megaphone' },
    { to: '/coordinator/phase', label: 'Phase control', icon: 'chart' },
    { to: '/coordinator/audit', label: 'Audit log', icon: 'list' },
  ];

  return (
    <Layout navItems={nav}>
      <Routes>
        <Route index element={<Cockpit />} />
        <Route path="pending" element={<Activate onChange={refreshBadges} />} />
        <Route path="teams" element={<Teams onChange={refreshBadges} />} />
        <Route path="teams/:teamId" element={<TeamDetail backTo="/coordinator/teams" />} />
        <Route path="allocation" element={<Allocation onChange={refreshBadges} />} />
        <Route path="mentors" element={<Mentors onChange={refreshBadges} />} />
        <Route path="milestones" element={<Milestones />} />
        <Route path="reviews" element={<ReviewsAndMarks />} />
        <Route path="announcements" element={<Announcements />} />
        <Route path="phase" element={<Phase />} />
        <Route path="audit" element={<Audit />} />
        <Route path="*" element={<Navigate to="/coordinator" replace />} />
      </Routes>
    </Layout>
  );
}
