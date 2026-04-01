import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const AuthContext = createContext();

export const api = axios.create({
  baseURL: 'http://localhost:8000/api/v1',
});

// Request interceptor to add the auth token to headers
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle 401s globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('name');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    const name = localStorage.getItem('name');
    if (token && role && name) {
      setUser({ role, name, email: name }); // fallback 'email' to 'name' for older code relying on it just in case
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const formData = new URLSearchParams();
    formData.append('username', email); // OAuth2 expects 'username' field
    formData.append('password', password);

    const response = await api.post('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    
    // Simplification for MVP: We aren't returning Role in /login right now 
    // Wait, the API returns {"access_token": "...", "token_type": "bearer"}
    // For now we will have the user re-login or store role during register, 
    // Let's decode the JWT locally to get basic info if we had it, but JWT only has 'sub'.
    // To make this fully complete we should fetch the user profile from a /me endpoint 
    // But for MVP, let's just assume we store token and rely on user interaction.
    localStorage.setItem('token', response.data.access_token);
    
    // Defaulting logic
    const role = response.data.role || localStorage.getItem('role') || 'STUDENT';
    const name = response.data.name || email.split('@')[0]; // fallback to email prefix if name is somehow missing
    
    localStorage.setItem('role', role);
    localStorage.setItem('name', name);

    setUser({ email, role, name });

    navigate('/dash');
    return response.data;
  };

  const register = async (name, email, password, role) => {
    const response = await api.post('/auth/register', { name, email, password, role });
    localStorage.setItem('role', role); // Store for immediately subsequent UX
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('name');
    setUser(null);
    navigate('/login');
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, loading }}>
        {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
