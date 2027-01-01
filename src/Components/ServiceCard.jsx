import { ArrowRight } from 'lucide-react'
import serviceHaircutFallback from '../assets/services/service-haircut.webp'

const ServiceCard = ({ icon, title, description, price, onClick, image }) => {
    const handleCardClick = (e) => {
        if (onClick) onClick(e);
        const element = document.getElementById('appointment');
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        } else {
            window.location.hash = 'appointment';
        }
    };

    return (
        <div
            onClick={handleCardClick}
            className="group w-full bg-white border border-hairline-soft cursor-pointer"
        >
            {/* Square full-bleed photograph on soft-cloud, zero padding */}
            <div className="relative aspect-square w-full overflow-hidden bg-soft-cloud">
                <img
                    src={image || serviceHaircutFallback}
                    alt={title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute top-3 left-3 w-10 h-10 rounded-full bg-ink text-white flex items-center justify-center text-lg">
                    {icon}
                </div>
            </div>

            {/* Metadata directly below with 8px rhythm — no card padding around image */}
            <div className="px-2 pt-3 pb-4 flex flex-col gap-2">
                <h3 className="text-base font-medium uppercase text-ink leading-tight">{title}</h3>
                <p className="text-sm text-mute leading-relaxed line-clamp-2">{description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-hairline-soft gap-3">
                    <span className="text-base font-medium text-ink">{price}</span>
                    <button className="editorial-pill inline-flex items-center gap-2 h-10 px-5 bg-ink text-white text-sm font-medium">
                        Book Now
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ServiceCard
