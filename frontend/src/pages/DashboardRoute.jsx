import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Navigate } from 'react-router-dom';
import TeacherDashboard from './TeacherDashboard';
import StudentDashboard from './StudentDashboard';

export default function DashboardRoute() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Choose the dashboard based on role
  if (user.role === 'TEACHER') {
    return <TeacherDashboard />;
  } else {
    // Default to student
    return <StudentDashboard />;
  }
}
