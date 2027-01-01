import { brands } from '../data/brands.js'

/** Static, flat grid of authentic partner brand logos — no marquee, fade, grayscale or shadow effects. */
function BrandCarousel() {
    return (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-20">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {brands.map((brand) => (
                    <div
                        key={brand.id}
                        className={`aspect-[4/3] border border-hairline-soft flex flex-col items-center justify-center p-5 ${brand.onDark ? 'bg-ink' : 'bg-soft-cloud'}`}
                    >
                        <img
                            src={brand.img}
                            alt={brand.name}
                            title={brand.name}
                            loading="lazy"
                            className="max-h-16 md:max-h-20 max-w-full w-auto object-contain"
                        />
                        <span className="sr-only">{brand.name}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default BrandCarousel
