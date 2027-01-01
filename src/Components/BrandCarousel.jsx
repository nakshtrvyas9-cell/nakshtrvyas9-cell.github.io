import { brands } from '../data/brands.js'

/** Single-line smooth logo marquee using authentic partner logos — flat, sharp, no fade/grayscale/shadow. */
function BrandCarousel() {
    return (
        <div className="brand-marquee relative overflow-hidden border-y border-hairline-soft bg-canvas">
            <div className="brand-marquee-track flex w-max">
                {[0, 1].map((copy) => (
                    <div className="flex shrink-0" key={copy} aria-hidden={copy === 1}>
                        {brands.map((brand) => (
                            <div
                                key={`${copy}-${brand.id}`}
                                className={`w-56 md:w-72 h-28 md:h-32 shrink-0 border-r border-hairline-soft flex items-center justify-center px-6 ${brand.onDark ? 'bg-ink' : 'bg-soft-cloud'}`}
                            >
                                <img
                                    src={brand.img}
                                    alt={copy === 0 ? brand.name : ''}
                                    title={brand.name}
                                    loading="lazy"
                                    className="max-h-14 md:max-h-16 max-w-full w-auto object-contain"
                                />
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    )
}

export default BrandCarousel
