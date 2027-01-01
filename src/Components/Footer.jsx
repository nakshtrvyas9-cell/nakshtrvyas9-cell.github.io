import { Link, NavLink, useNavigate } from 'react-router-dom'
import BrandLogo from './BrandLogo.jsx'


function Footer() {
    const navigate = useNavigate();
    // Simple function to navigate to section
    const goToSection = (sectionId) => {
        navigate('/')
        setTimeout(() => {
            const section = document.getElementById(sectionId)
            if (section) {
                section.scrollIntoView({ behavior: 'smooth' })
            }
        }, 100)
    }
    return (
        <footer className='bg-obsidian border-t border-white/10'>
            <div className="max-w-[1440px] mx-auto px-6 lg:px-20 pt-12 pb-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-hairline">
                <div className="col-span-2 md:col-span-1">
                  <h3 className="text-base font-semibold text-ink mb-4">Elegance</h3>
                  <p className="text-sm text-mute leading-relaxed">Est. 2011 â€” Gentlemen's Grooming. Precision craft, modern edge.</p>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink mb-4">Explore</h3>
                  <ul className="space-y-2 text-sm text-mute">
                    <li><button onClick={() => goToSection('services')} className="hover:text-ink hover:underline">Services</button></li>
                    <li><button onClick={() => goToSection('reviews')} className="hover:text-ink hover:underline">Reviews</button></li>
                    <li><NavLink to="/contact" className="hover:text-ink hover:underline">Contact</NavLink></li>
                    <li><button onClick={() => goToSection('appointment')} className="hover:text-ink hover:underline">Book Appointment</button></li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink mb-4">Help</h3>
                  <ul className="space-y-2 text-sm text-mute">
                    <li><a href="tel:+923001234567" className="hover:text-ink hover:underline">+92 300 1234567</a></li>
                    <li><a href="mailto:info@elegance.com" className="hover:text-ink hover:underline">info@elegance.com</a></li>
                    <li><button onClick={() => goToSection('about')} className="hover:text-ink hover:underline">Our Story</button></li>
                    <li><NavLink to="/register" className="hover:text-ink hover:underline">Sign In</NavLink></li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink mb-4">Follow</h3>
                  <div className="flex items-center gap-3 social-icons">
                    <a href="#" aria-label="Facebook" className="w-10 h-10 rounded-full bg-soft-cloud text-ink flex items-center justify-center hover:bg-ink hover:text-white transition-colors"><i className="fab fa-facebook-f"></i></a>
                    <a href="#" aria-label="Twitter" className="w-10 h-10 rounded-full bg-soft-cloud text-ink flex items-center justify-center hover:bg-ink hover:text-white transition-colors"><i className="fab fa-twitter"></i></a>
                    <a href="#" aria-label="Instagram" className="w-10 h-10 rounded-full bg-soft-cloud text-ink flex items-center justify-center hover:bg-ink hover:text-white transition-colors"><i className="fab fa-instagram"></i></a>
                  </div>
                </div>
              </div>
              <div className="pt-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-[9px] text-mute">
                <span>&copy; {new Date().getFullYear()} Elegance Salon. All rights reserved.</span>
                <span>123 Main Street, Gulberg III, Lahore Â· Monâ€“Sat 11:00 AM â€“ 8:00 PM</span>
              </div>
            </div>
            {/* Legacy compact brand footer (hidden in editorial mode) */}
            <div className="hidden py-10 px-4 sm:px-6 lg:px-8 flex md:flex-row flex-col justify-center md:justify-between space-y-4 md:space-y-0 items-center mx-auto max-w-7xl">
                <div className="flex items-center">
                    <div className="logo ">
                        <Link to="/">
                            <BrandLogo width={150} height={70} />
                        </Link>
                    </div>
                </div>
                <div className="navigation-links flex items-center gap-12 uppercase font-medium text-sm tracking-widest mt-3">
                    <NavLink
                        to="/"
                        className={({ isActive }) =>
                            isActive ? 'text-champagne font-bold' : 'text-white hover:text-champagne transition-colors duration-500 ease-luxury'
                        }
                    >
                        Home
                    </NavLink>
                    <a
                        href="#"
                        onClick={(e) => {
                            e.preventDefault()
                            goToSection('services')
                        }}
                        className='text-white hover:text-champagne transition-colors duration-500 ease-luxury'
                    >
                        Services
                    </a>
                    <NavLink
                        to="/contact"
                        className={({ isActive }) =>
                            isActive ? 'text-champagne font-bold' : 'text-white hover:text-champagne transition-colors duration-500 ease-luxury'
                        }
                    >
                        Contact
                    </NavLink>

                </div>
                {/* social */}
                <div className="social-icons flex items-center gap-6 mt-4 md:mt-3">
                    <a href="#" className="text-white hover:text-champagne transition-colors duration-500 ease-luxury">
                        <i className="fab fa-facebook-f"></i>
                    </a>
                    <a href="#" className="text-white hover:text-champagne transition-colors duration-500 ease-luxury">
                        <i className="fab fa-twitter"></i>
                    </a>
                    <a href="#" className="text-white hover:text-champagne transition-colors duration-500 ease-luxury">
                        <i className="fab fa-instagram"></i>
                    </a>
                </div>
            </div>
            <div className="bg-obsidian-card text-white py-10 border-t border-white/10">
                <div className="container mx-auto text-center">
                    <p className="text-sm">&copy; {new Date().getFullYear()} Elegance. All rights reserved.</p>
                </div>
            </div>
        </footer>
    )
}

export default Footer
