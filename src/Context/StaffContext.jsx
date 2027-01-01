/* eslint-disable react-refresh/only-export-components */
import { useState, createContext, useContext, useEffect } from "react"
import { api, asResult } from "../api/client"

const StaffContext = createContext()

const DAY_INDEX = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }

function toAvailability(schedule) {
    return Object.entries(schedule || {})
        .filter(([day, slot]) => slot && DAY_INDEX[day] !== undefined && slot.start && slot.end)
        .map(([day, slot]) => ({
            dayOfWeek: DAY_INDEX[day],
            startTime: slot.start,
            endTime: slot.end,
            isAvailable: true
        }))
}

function toBackendStaffPayload(data) {
    return {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined && data.phone !== '' ? { phone: data.phone } : {}),
        ...(data.password ? { password: data.password } : {}),
        ...(data.role !== undefined ? { jobTitle: data.role } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.experience !== undefined ? { experience: data.experience } : {}),
        ...(data.rating !== undefined ? { rating: Number(data.rating) } : {}),
        ...(data.commission !== undefined ? { commission: Number(data.commission) } : {}),
        ...(data.specialties !== undefined ? { specialties: data.specialties } : {}),
        ...(data.avatar !== undefined ? { avatar: data.avatar } : {}),
        ...(data.status !== undefined ? { status: data.status.toUpperCase() } : {}),
        ...(data.schedule ? { availability: toAvailability(data.schedule) } : {})
    }
}

export function StaffProvider({ children }) {
    const [staff, setStaff] = useState([])

    const loadStaff = async () => {
        try {
            const response = await api.get('/staff?limit=100')
            setStaff(response?.data || [])
        } catch (err) {
            console.error('Failed to load staff:', err.message)
            setStaff([])
        }
    }

    useEffect(() => { loadStaff() }, [])

    const addNewStaff = async (newMember) => {
        if (!newMember) return { error: 'Invalid staff data provided.' }
        if (!newMember.name || !newMember.email || !newMember.phone || !newMember.role || !newMember.password) {
            return { error: 'Please fill in all required fields (password required for staff accounts).' }
        }
        const result = await asResult(() => api.post('/staff', toBackendStaffPayload(newMember)))
        if (result.success) {
            setStaff(prev => [...prev, result.data])
            return { success: 'Staff member added successfully.', member: result.data }
        }
        return { error: result.error }
    }

    const removeStaff = async (staffId) => {
        const result = await asResult(() => api.delete(`/staff/${staffId}`))
        if (result.success) {
            setStaff(prev => prev.filter(member => String(member.id) !== String(staffId)))
            return { success: 'Staff member removed successfully.' }
        }
        return { error: result.error }
    }

    const updateStaff = async (staffId, updatedData) => {
        const result = await asResult(() => api.patch(`/staff/${staffId}`, toBackendStaffPayload(updatedData)))
        if (result.success) {
            setStaff(prev => prev.map(member => String(member.id) === String(staffId) ? result.data : member))
            return { success: 'Staff member updated successfully.', member: result.data }
        }
        return { error: result.error }
    }

    const getStaffBySpecialty = (specialty) =>
        staff.filter(member =>
            (member.specialties || []).some(s => s.toLowerCase() === specialty.toLowerCase()) &&
            member.status === 'active'
        )

    // UI hint only — the backend validates real availability inside a DB transaction.
    const getAvailableStaff = (date, time, service) => {
        const dayOfWeek = new Date(`${date}T12:00:00Z`).toLocaleString('en-US', { weekday: 'long' }).toLowerCase()
        return staff.filter(member => {
            if (member.status !== 'active') return false
            const schedule = member.schedule?.[dayOfWeek]
            if (!schedule) return false
            const normalized = String(service || '').toLowerCase()
            const hasSpecialty = (member.specialties || []).some(spec => {
                const norm = spec.toLowerCase()
                return norm === normalized || norm.startsWith(normalized) || normalized.startsWith(norm)
            })
            if (!hasSpecialty) return false
            return time >= schedule.start && time <= schedule.end
        })
    }

    const getActiveStaff = () => staff.filter(member => member.status === 'active')
    const getStaffById = (id) => staff.find(member => String(member.id) === String(id))

    const value = {
        staff,
        addNewStaff,
        removeStaff,
        getStaffBySpecialty,
        getAvailableStaff,
        getActiveStaff,
        updateStaff,
        getStaffById,
        refreshStaff: loadStaff
    }

    return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>
}

export function useStaff() {
    return useContext(StaffContext)
}
