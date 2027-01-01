/* eslint-disable react-refresh/only-export-components */
import { useState, createContext, useContext, useEffect, useCallback } from "react"
import { api, asResult } from "../api/client"
import { useAuth } from "./AuthContext"
import { toDbStatus } from "../api/status"

const AppointmentContext = createContext()

export function AppointmentProvider({ children }) {
    const [appointments, setAppointments] = useState([])
    const [services, setServices] = useState([])
    const [loading, setLoading] = useState(false)
    const { currentUser } = useAuth()

    const refreshAppointments = useCallback(async (user = currentUser) => {
        try {
            setLoading(true)
            let path = null
            if (user?.role === 'admin' || user?.accountRole === 'admin') {
                path = '/appointments?limit=100'
            } else if (user?.accountRole === 'staff' || user?.role === 'staff') {
                path = `/staff/${user.id}/appointments?limit=100`
            } else if (user) {
                path = '/users/me/appointments?limit=100'
            }
            if (!path) {
                setAppointments([])
                return
            }
            const response = await api.get(path)
            setAppointments(response?.data || [])
        } catch (err) {
            console.error('Failed to load appointments:', err.message)
            setAppointments([])
        } finally {
            setLoading(false)
        }
    }, [currentUser])

    useEffect(() => {
        refreshAppointments(currentUser)
    }, [currentUser, refreshAppointments])

    useEffect(() => {
        let active = true
        api.get('/services?limit=100')
            .then(res => { if (active) setServices(res?.data || []) })
            .catch(() => {})
        return () => { active = false }
    }, [])

    const resolveServiceId = (service) => {
        if (service?.id && /^[0-9a-f-]{36}$/i.test(service.id)) return service.id
        const name = typeof service === 'string' ? service : service?.name
        return services.find(s => s.name.toLowerCase() === String(name || '').toLowerCase())?.id
    }

    const bookAppointment = async (appointmentData) => {
        const result = await asResult(() => api.post('/appointments', {
            name: appointmentData.name,
            email: appointmentData.email,
            phoneNumber: appointmentData.phoneNumber || appointmentData.phone,
            date: appointmentData.date,
            time: appointmentData.time,
            message: appointmentData.message,
            services: (appointmentData.selectedService || []).map(s => ({ name: s.name }))
        }))
        if (!result.success) return result
        await refreshAppointments()
        return {
            success: true,
            data: result.data,
            assignments: (result.data?.items || []).map(item => ({
                service: item.service?.name,
                stylist: item.stylist?.name
            }))
        }
    }

    const displayAppointmentsByUser = async () => {
        try {
            if (!currentUser) return { success: false, error: 'User not authenticated' }
            const response = await api.get('/users/me/appointments?limit=100')
            const data = response?.data || []
            return data.length ? { success: true, data } : { success: false, error: 'Appointments not Found' }
        } catch (err) {
            return { success: false, error: err.message }
        }
    }

    const cancelAppointment = async (appointmentId) => {
        const result = await asResult(() => api.post(`/appointments/${appointmentId}/cancel`, {}))
        if (result.success) await refreshAppointments()
        return result.success ? { success: true } : { success: false, error: result.error }
    }

    const rescheduleAppointment = async (appointmentId, newDate, newTime) => {
        const result = await asResult(() => api.post(`/appointments/${appointmentId}/reschedule`, {
            date: newDate,
            time: newTime
        }))
        if (result.success) await refreshAppointments()
        return result.success ? { success: true } : { success: false, error: result.error }
    }

    const changeStatus = async (appointmentId, newStatus) => {
        const dbStatus = toDbStatus(newStatus) || newStatus
        const result = await asResult(() => api.patch(`/appointments/${appointmentId}`, { status: dbStatus }))
        if (result.success) await refreshAppointments()
        return result.success ? { success: true } : { success: false, error: result.error }
    }

    const changeStylist = async (appointmentId, appointmentDate, appointmentTime, appointmentService, newStylistId) => {
        const appointment = appointments.find(a => String(a.id) === String(appointmentId))
        if (!appointment) return { success: false, error: 'Appointment not found' }
        if (!appointment.items?.some(item => item.service?.name === appointmentService)) {
            return { success: false, error: `Service "${appointmentService}" not found in this appointment.` }
        }
        const items = appointment.items.map(item => ({
            serviceId: resolveServiceId(item.service),
            ...(item.service?.name === appointmentService ? { staffProfileId: newStylistId } : {})
        }))
        if (items.some(i => !i.serviceId)) return { success: false, error: 'Unable to resolve service reference.' }

        const result = await asResult(() => api.patch(`/appointments/${appointmentId}`, {
            date: appointmentDate,
            time: appointmentTime,
            items
        }))
        if (result.success) await refreshAppointments()
        return result.success ? { success: true } : { success: false, error: result.error }
    }

    const updateAppointment = async (appointmentId, updatedData) => {
        const payload = {}
        if (updatedData.status) payload.status = toDbStatus(updatedData.status) || updatedData.status
        if (updatedData.notes !== undefined) payload.notes = updatedData.notes
        if (updatedData.name) payload.clientName = updatedData.name
        if (updatedData.email) payload.clientEmail = updatedData.email
        if (updatedData.phone || updatedData.phoneNumber) payload.clientPhone = updatedData.phone || updatedData.phoneNumber
        if (updatedData.date) payload.date = updatedData.date
        if (updatedData.time) payload.time = updatedData.time
        if (updatedData.items) {
            payload.items = updatedData.items.map(item => ({
                serviceId: resolveServiceId(item.service),
                ...(item.stylist?.id ? { staffProfileId: item.stylist.id } : {})
            }))
            if (payload.items.some(i => !i.serviceId)) {
                return { success: false, error: 'Unable to resolve one or more services.' }
            }
        }
        if (!Object.keys(payload).length) return { success: false, error: 'No fields to update' }

        const result = await asResult(() => api.patch(`/appointments/${appointmentId}`, payload))
        if (result.success) await refreshAppointments()
        return result.success ? { success: true } : { success: false, error: result.error }
    }

    const deleteAppointment = async (appointmentId) => {
        const result = await asResult(() => api.delete(`/appointments/${appointmentId}`))
        if (result.success) await refreshAppointments()
        return result.success ? { success: true } : { success: false, error: result.error }
    }

    const getAppointmentsForStaff = (staffId) =>
        appointments.filter(a =>
            a.items?.some(item =>
                String(item.stylist?.id) === String(staffId) ||
                (currentUser && item.stylist?.email?.toLowerCase() === currentUser.email?.toLowerCase())
            )
        )

    const value = {
        appointments,
        loading,
        refreshAppointments,
        bookAppointment,
        displayAppointmentsByUser,
        getAppointmentsForStaff,
        cancelAppointment,
        rescheduleAppointment,
        changeStatus,
        changeStylist,
        updateAppointment,
        deleteAppointment
    }

    return <AppointmentContext.Provider value={value}>{children}</AppointmentContext.Provider>
}

export function useAppointment() {
    return useContext(AppointmentContext)
}
