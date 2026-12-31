import { useState, useMemo } from 'react'
import { services } from '../data/services'
import { useMessage } from '../Context/MessageContext.jsx'
import { useAppointment } from '../Context/AppointmentContext.jsx'
import { useAuth } from '../Context/AuthContext.jsx'

function AppointmentFormContact() {
    const { currentUser } = useAuth()
    const { showMessage } = useMessage()
    const { bookAppointment } = useAppointment()

    const [activeCategory, setActiveCategory] = useState(0)
    const [selectedService, setSelectedService] = useState([])
    const [name, setName] = useState(currentUser ? currentUser.name : '')
    const [email, setEmail] = useState(currentUser ? currentUser.email : '')
    const [phoneNumber, setPhoneNumber] = useState(currentUser ? currentUser.phone : '')
    const [date, setDate] = useState('')
    const [time, setTime] = useState('')
    const [message, setMessage] = useState('')

    const totalPrice = useMemo(
        () => selectedService.reduce((sum, s) => sum + parseFloat(s.price.replace('$', '')), 0),
        [selectedService]
    )

    const toggleService = (service) => {
        setSelectedService(prev => {
            const exists = prev.find(s => s.name === service.name)
            if (exists) return prev.filter(s => s.name !== service.name)
            return [...prev, { name: service.name, price: service.price }]
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (selectedService.length === 0) {
            showMessage('error', 'Please select a service before submitting the form.')
            return
        }
        if (name === '' || email === '' || phoneNumber === '' || date === '' || time === '') {
            showMessage('error', 'Please fill in all required fields.')
            return
        }
        if (date < new Date().toISOString().split('T')[0]) {
            showMessage('error', 'Please select a Correct date.')
            return
        }
        if (time < '11:00' || time > '20:00') {
            showMessage('error', 'Please select a time between 11:00 AM and 8:00 PM.')
            return
        }
        const selectedDate = new Date(date)
        if (selectedDate.getDay() === 0) {
            showMessage('error', 'Appointments cannot be booked on Sundays. Please select another day.')
            return
        }
        const phonePattern = /^(03\d{2}-\d{7}|\+923\d{9})$/
        if (!phonePattern.test(phoneNumber)) {
            showMessage('error', 'Please enter a valid Pakistani phone number (e.g., 0336-3090793 or +9233363090793).')
            return
        }

        const formData = {
            name, email, phoneNumber, selectedService, date, time, message, totalPrice
        }

        const result = await bookAppointment(formData)
        if (result && result.success) {
            const assignmentSummary = result.assignments
                .map(a => `${a.service} → ${a.stylist}`)
                .join(', ')
            showMessage('success', `Booking confirmed! ${assignmentSummary}`)
            setName('')
            setEmail('')
            setPhoneNumber('')
            setSelectedService([])
            setDate('')
            setTime('')
            setMessage('')
        } else {
            showMessage('error', result?.error || 'An error occurred while booking your appointment. Please try again later.')
        }
    }

    return (
        <form onSubmit={handleSubmit} className="booking-card w-full mt-1">
            <span className="booking-eyebrow">BOOK YOUR VISIT</span>
            <h3 className="booking-title"><span>Make An</span> Appointment</h3>
            <p className="booking-subtitle">Fill in your details, choose a time, and we'll take care of the rest.</p>
            <div className="booking-divider" />

            {/* 01 — Personal details */}
            <div>
                <span className="booking-eyebrow">01 / Your Details</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                    <div className="sm:col-span-2">
                        <label className="booking-label" htmlFor="name">Full Name *</label>
                        <input type="text" placeholder="Hassan Waheed Ali" id="name" value={name} onChange={(e) => setName(e.target.value)} className="booking-input" required />
                    </div>
                    <div>
                        <label className="booking-label" htmlFor="email">Email Address *</label>
                        <input type="email" placeholder="you@example.com" id="email" value={email} onChange={(e) => setEmail(e.target.value)} className="booking-input" required />
                    </div>
                    <div>
                        <label className="booking-label" htmlFor="phone">Phone Number *</label>
                        <input type="tel" placeholder="0336-3090793" id="phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="booking-input" required />
                    </div>
                </div>
            </div>

            <div className="booking-divider" />

            {/* 02 — Date & time */}
            <div>
                <span className="booking-eyebrow">02 / Date &amp; Time</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                    <div>
                        <label className="booking-label" htmlFor="date">Preferred Date *</label>
                        <input type="date" id="date" value={date} onChange={(e) => setDate(e.target.value)} min={new Date().toISOString().split('T')[0]} className="booking-input" required />
                    </div>
                    <div>
                        <label className="booking-label" htmlFor="time">Preferred Time *</label>
                        <input type="time" id="time" value={time} onChange={(e) => setTime(e.target.value)} min="11:00" max="20:00" className="booking-input" required />
                    </div>
                </div>
                <div className="booking-hint mt-3">
                    <span aria-hidden="true">✦</span>
                    <span><strong>Mon – Sat, 11:00 AM – 8:00 PM.</strong> Closed on Sundays.</span>
                </div>
            </div>

            <div className="booking-divider" />

            {/* 03 — Services */}
            <div>
                <span className="booking-eyebrow">03 / Select Services *</span>
                <div className="booking-tabs mt-2">
                    {services.map((category, index) => (
                        <button
                            key={category.title}
                            type="button"
                            onClick={() => setActiveCategory(index)}
                            className={`booking-tab ${activeCategory === index ? 'is-active' : ''}`}
                        >
                            {category.title}
                        </button>
                    ))}
                </div>

                <div className="booking-service-grid">
                    {services[activeCategory].items.map((service) => {
                        const isSelected = selectedService.some(s => s.name === service.name)
                        return (
                            <button
                                key={service.name}
                                type="button"
                                onClick={() => toggleService(service)}
                                className={`booking-service-tile ${isSelected ? 'is-selected' : ''}`}
                            >
                                <span>
                                    <span className="booking-service-name">{service.name}</span>
                                    <span className="booking-service-price">{service.price}</span>
                                </span>
                                <span className="booking-service-check">✓</span>
                            </button>
                        )
                    })}
                </div>

                {selectedService.length > 0 && (
                    <>
                        <div className="booking-chips">
                            {selectedService.map(s => (
                                <span className="booking-chip" key={s.name}>
                                    {s.name} · {s.price}
                                    <button type="button" onClick={() => toggleService(s)} aria-label={`Remove ${s.name}`}>✕</button>
                                </span>
                            ))}
                        </div>
                        <div className="booking-total mt-4">
                            <span>Estimated Total</span>
                            <strong>${totalPrice}</strong>
                        </div>
                    </>
                )}
            </div>

            <div className="booking-divider" />

            {/* 04 — Notes */}
            <div>
                <label className="booking-label" htmlFor="message">Additional Notes (Optional)</label>
                <textarea placeholder="Tell us about your preferred style or any special requests" id="message" value={message} onChange={(e) => setMessage(e.target.value)} className="booking-input resize-none" rows={3} />
            </div>

            <div className="booking-actions">
                <button type="submit" className="booking-btn booking-btn--primary">
                    Book An Appointment <span aria-hidden="true">→</span>
                </button>
            </div>
        </form>
    )
}

export default AppointmentFormContact
