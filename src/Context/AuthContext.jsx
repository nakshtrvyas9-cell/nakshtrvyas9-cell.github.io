/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";
import { api, ApiClientError, asResult } from "../api/client";
import { useMessage } from "./MessageContext";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [currentUser, setCurrentUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const { showMessage } = useMessage();

    useEffect(() => {
        let active = true;
        const loadSession = async () => {
            try {
                const response = await api.get('/auth/session');
                if (!active) return;
                const user = response?.data?.user || null;
                setCurrentUser(user);
                setIsAuthenticated(Boolean(user));
            } catch (err) {
                if (!active) return;
                if (!(err instanceof ApiClientError && err.status === 401)) {
                    console.error('Failed to restore session:', err.message);
                }
                setCurrentUser(null);
                setIsAuthenticated(false);
            } finally {
                if (active) setLoading(false);
            }
        };
        loadSession();
        return () => { active = false; };
    }, []);

    const register = async (userData) => {
        const result = await asResult(() => api.post('/auth/register', {
            fullname: userData.fullname || userData.name,
            email: userData.email,
            phone: userData.phone,
            password: userData.password
        }));
        if (result.success) {
            setCurrentUser(result.data?.user || null);
            setIsAuthenticated(true);
        }
        return result;
    };

    const login = async (userData) => {
        const result = await asResult(() => api.post('/auth/login', {
            email: userData.email,
            password: userData.password,
            rememberMe: Boolean(userData.rememberMe)
        }));
        if (result.success) {
            setCurrentUser(result.data?.user || null);
            setIsAuthenticated(true);
            if (typeof showMessage === 'function') showMessage('success', 'Logged in successfully');
        }
        return result;
    };

    const logout = async () => {
        try { await api.post('/auth/logout'); } catch { /* clear local state regardless */ }
        setCurrentUser(null);
        setIsAuthenticated(false);
        if (typeof showMessage === 'function') showMessage('success', 'Logged out successfully');
    };

    const updatedUser = async (user) => {
        const result = await asResult(() => api.patch('/users/me', {
            ...(user.name ? { name: user.name } : {}),
            ...(user.email ? { email: user.email } : {}),
            ...(user.phone !== undefined ? { phone: user.phone || undefined } : {}),
            ...(user.avatar !== undefined ? { avatar: user.avatar } : {})
        }));
        if (result.success) {
            setCurrentUser(result.data);
        }
        return result;
    };

    const forgotPassword = (email) => asResult(() => api.post('/auth/forgot-password', { email }));
    const resetPassword = (token, password) => asResult(() => api.post('/auth/reset-password', { token, password }));
    const changePassword = (currentPassword, newPassword) =>
        asResult(() => api.post('/auth/change-password', { currentPassword, newPassword }));

    const value = {
        currentUser,
        loading,
        isAuthenticated,
        register,
        login,
        logout,
        updatedUser,
        forgotPassword,
        resetPassword,
        changePassword
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    return useContext(AuthContext);
}
