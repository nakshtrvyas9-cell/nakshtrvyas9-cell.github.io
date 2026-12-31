import { useState, useRef, memo } from 'react'
import { services } from '../data/services.js'
import { useAppointment } from '../Context/AppointmentContext.jsx'
import { useAuth } from '../Context/AuthContext.jsx'
import { useMessage } from '../Context/MessageContext.jsx'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

/** Reusable live booking summary panel */
function BookingSummary({ selectedService, totalPrice, date, time }) {
    const formattedDate = date
        ? new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        : ''

    return (
        <div className="booking-summary">
            <h4 className="booking-summary__title">Your Appointment</h4>

            <div className="booking-summary-list">
                {selectedService.length === 0 ? (
                    <p className="booking-summary-empty">Select a service to get started.</p>
                ) : (
                    selectedService.map((s) => (
                        <div className="booking-summary-row" key={s.name}>
                            <span>{s.name}</span>
                            <span>{s.price}</span>
                        </div>
                    ))
                )}

                {(date || time) && (
                    <div className="booking-summary-row pt-2 border-t border-white/10">
                        <span>Schedule</span>
                        <span>{[formattedDate, time].filter(Boolean).join(' · ') || '—'}</span>
                    </div>
                )}
            </div>

            <div className="booking-total">
                <span>Estimated Total</span>
                <strong>${totalPrice}</strong>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-champagne-muted">
                Your stylist is assigned automatically based on service and availability. No payment required today.
            </p>
        </div>
    )
}

/** =========================================================================
 *  STEP 1: SELECT SERVICES
 *  ========================================================================= */
const Step1Selection = memo(({
    selectedService, toggleService, activeCategory, setActiveCategory,
    totalPrice, onNext
}) => {
    return (
        <div className="flex flex-col">
            <span className="booking-eyebrow">Step 01 / Services</span>
            <h3 className="booking-title">Choose Your <span>Ritual</span></h3>
            <p className="booking-subtitle">Pick one or more services — we'll match you with an available artisan.</p>
            <div className="booking-divider" />

            <div className="booking-tabs">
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
                <div className="booking-chips">
                    {selectedService.map(s => (
                        <span className="booking-chip" key={s.name}>
                            {s.name} · {s.price}
                            <button type="button" onClick={() => toggleService(s)} aria-label={`Remove ${s.name}`}>✕</button>
                        </span>
                    ))}
                </div>
            )}

            <div className="booking-actions">
                <button type="button" onClick={onNext} className="booking-btn booking-btn--primary">
                    Continue to Schedule <span aria-hidden="true">→</span>
                </button>
            </div>
        </div>
    )
})

/** =========================================================================
 *  STEP 2: DATE & TIME
 *  ========================================================================= */
const Step2Schedule = memo(({
    date, setDate, time, setTime, onPrev, onNext
}) => {
    return (
        <div className="flex flex-col">
            <span className="booking-eyebrow">Step 02 / Schedule</span>
            <h3 className="booking-title">Pick A <span>Time</span></h3>
            <p className="booking-subtitle">Choose a date and slot that suits you. We'll confirm your artisan instantly.</p>
            <div className="booking-divider" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label className="booking-label" htmlFor="booking-date">Select Date</label>
                    <input
                        id="booking-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className="booking-input"
                        required
                    />
                </div>
                <div>
                    <label className="booking-label" htmlFor="booking-time">Choose Time</label>
                    <input
                        id="booking-time"
                        type="time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        min="11:00"
                        max="20:00"
                        className="booking-input"
                        required
                    />
                </div>
            </div>

            <div className="booking-hint mt-4">
                <span aria-hidden="true">✦</span>
                <span><strong>Opening hours:</strong> Monday – Saturday, 11:00 AM – 8:00 PM. Closed on Sundays.</span>
            </div>

            <div className="booking-actions">
                <button type="button" onClick={onPrev} className="booking-btn booking-btn--ghost">← Back</button>
                <button type="button" onClick={onNext} className="booking-btn booking-btn--primary">
                    Final Details <span aria-hidden="true">→</span>
                </button>
            </div>
        </div>
    )
})

/** =========================================================================
 *  STEP 3: YOUR DETAILS
 *  ========================================================================= */
const Step3Details = memo(({
    name, setName, email, setEmail, phoneNumber, setPhoneNumber, message, setMessage, onPrev, onSubmit
}) => {
    return (
        <div className="flex flex-col">
            <span className="booking-eyebrow">Step 03 / Details</span>
            <h3 className="booking-title">Almost <span>There</span></h3>
            <p className="booking-subtitle">Leave your details and we'll have everything ready for your arrival.</p>
            <div className="booking-divider" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                    <label className="booking-label" htmlFor="booking-name">Full Name</label>
                    <input id="booking-name" type="text" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} className="booking-input" required />
                </div>
                <div>
                    <label className="booking-label" htmlFor="booking-email">Email Address</label>
                    <input id="booking-email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="booking-input" required />
                </div>
                <div>
                    <label className="booking-label" htmlFor="booking-phone">Phone Number</label>
                    <input id="booking-phone" type="tel" placeholder="0336-3090793" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="booking-input" required />
                </div>
                <div className="sm:col-span-2">
                    <label className="booking-label" htmlFor="booking-message">Additional Requests (Optional)</label>
                    <textarea id="booking-message" placeholder="Any preferences for your stylist?" value={message} onChange={(e) => setMessage(e.target.value)} className="booking-input resize-none" rows={3} />
                </div>
            </div>

            <div className="booking-actions">
                <button type="button" onClick={onPrev} className="booking-btn booking-btn--ghost">← Back</button>
                <button type="submit" onClick={onSubmit} className="booking-btn booking-btn--primary">
                    Confirm Booking <span aria-hidden="true">✓</span>
                </button>
            </div>
        </div>
    )
})

/** =========================================================================
 *  MAIN COMPONENT (State Machine & GSAP Animations)
 *  ========================================================================= */
function Appointment() {
    const { currentUser } = useAuth()
    const { showMessage } = useMessage()
    const { bookAppointment } = useAppointment()

    const [currentStep, setCurrentStep] = useState(1)
    const [activeCategory, setActiveCategory] = useState(0)
    const containerRef = useRef(null)

    const [name, setName] = useState(currentUser ? currentUser.name : '')
    const [email, setEmail] = useState(currentUser ? currentUser.email : '')
    const [phoneNumber, setPhoneNumber] = useState(currentUser ? currentUser.phone : '')
    const [selectedService, setSelectedService] = useState([])
    const [date, setDate] = useState('')
    const [time, setTime] = useState('')
    const [message, setMessage] = useState('')

    const totalPrice = selectedService.reduce((sum, s) => sum + parseFloat(s.price.replace('$', '')), 0)

    const toggleService = (service) => {
        setSelectedService(prev => {
            const exists = prev.find(s => s.name === service.name)
            if (exists) return prev.filter(s => s.name !== service.name)
            return [...prev, { name: service.name, price: service.price }]
        })
    }

    // GSAP Step Transition Logic
    useGSAP(() => {
        const steps = gsap.utils.toArray('.form-step')
        steps.forEach((step, index) => {
            const stepNum = index + 1
            if (stepNum === currentStep) {
                gsap.fromTo(step,
                    { autoAlpha: 0, x: 24 },
                    { autoAlpha: 1, x: 0, duration: 0.55, ease: 'power3.out', force3D: true, display: 'block' }
                )
            } else if (stepNum < currentStep) {
                gsap.to(step, { autoAlpha: 0, x: -24, duration: 0.4, ease: 'power3.out', force3D: true, display: 'none' })
            } else {
                gsap.set(step, { autoAlpha: 0, x: 24, display: 'none' })
            }
        })
    }, { dependencies: [currentStep], scope: containerRef })

    const handleNextStep1 = () => {
        if (selectedService.length === 0) {
            showMessage('warning', 'Please select at least one service to continue.')
            return
        }
        setCurrentStep(2)
    }

    const handleNextStep2 = () => {
        if (!date || !time) {
            showMessage('warning', 'Please choose a valid date and time.')
            return
        }
        if (date < new Date().toISOString().split('T')[0]) {
            showMessage('error', 'Please select a correct upcoming date.')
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
        setCurrentStep(3)
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!name || !email || !phoneNumber) {
            showMessage('error', 'Personal details are required.')
            return
        }
        const phonePattern = /^(03\d{2}-\d{7}|\+923\d{9})$/
        if (!phonePattern.test(phoneNumber)) {
            showMessage('error', 'Please enter a valid Pakistani phone number (e.g., 0336-3090793).')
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

            setSelectedService([])
            setDate('')
            setTime('')
            setMessage('')
            setCurrentStep(1)
        } else {
            showMessage('error', result?.error || 'An error occurred while booking.')
        }
    }

    const steps = [
        { num: 1, label: 'Services' },
        { num: 2, label: 'Schedule' },
        { num: 3, label: 'Details' }
    ]

    return (
        <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.8fr)] gap-6 lg:gap-8 items-start" ref={containerRef}>
            {/* Main wizard card */}
            <div className="booking-card">
                <div className="booking-stepper">
                    {steps.map((step) => (
                        <button
                            key={step.num}
                            type="button"
                            disabled={step.num > currentStep}
                            onClick={() => step.num < currentStep && setCurrentStep(step.num)}
                            className={`booking-step ${step.num === currentStep ? 'is-active' : step.num < currentStep ? 'is-done' : ''}`}
                        >
                            <span className="booking-step__num">{step.num < currentStep ? '✓' : step.num}</span>
                            <span className="booking-step__label">{step.label}</span>
                        </button>
                    ))}
                </div>

                <form onSubmit={(e) => e.preventDefault()} className="relative">
                    <div className="form-step hidden w-full">
                        <Step1Selection
                            selectedService={selectedService} toggleService={toggleService}
                            activeCategory={activeCategory} setActiveCategory={setActiveCategory}
                            totalPrice={totalPrice} onNext={handleNextStep1}
                        />
                    </div>

                    <div className="form-step hidden w-full">
                        <Step2Schedule
                            date={date} setDate={setDate} time={time} setTime={setTime}
                            onPrev={() => setCurrentStep(1)} onNext={handleNextStep2}
                        />
                    </div>

                    <div className="form-step hidden w-full">
                        <Step3Details
                            name={name} setName={setName} email={email} setEmail={setEmail}
                            phoneNumber={phoneNumber} setPhoneNumber={setPhoneNumber}
                            message={message} setMessage={setMessage}
                            onPrev={() => setCurrentStep(2)} onSubmit={handleSubmit}
                        />
                    </div>
                </form>
            </div>

            {/* Live summary + salon info */}
            <aside className="booking-aside">
                <BookingSummary selectedService={selectedService} totalPrice={totalPrice} date={date} time={time} />
                <div className="booking-info">
                    <h4>Visit The Salon</h4>
                    <p>Mon – Sat · 11:00 AM – 8:00 PM<br />Sunday · Closed</p>
                    <p className="mt-2">123 Main Street, Gulberg III, Lahore</p>
                    <p className="mt-2 text-champagne font-semibold">+92 300 1234567</p>
                </div>
            </aside>
        </div>
    )
}

export default Appointment
