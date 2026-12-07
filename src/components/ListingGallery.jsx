import { useState } from "react";

export default function ListingGallery({ property }) {
  const photos = property.photos?.length ? property.photos : [property.image];
  const [active, setActive] = useState(0);
  const current = photos[active];

  return (
    <div className="listing-gallery" aria-label="Listing photos">
      <div className="gallery-image">
        <img src={current} alt={`${property.title} — photo ${active + 1} of ${photos.length}`} />
        {photos.length > 1 && (
          <div className="gallery-controls">
            <button type="button" aria-label="Previous photo" onClick={() => setActive((active + photos.length - 1) % photos.length)}>‹</button>
            <span aria-live="polite">{active + 1} / {photos.length}</span>
            <button type="button" aria-label="Next photo" onClick={() => setActive((active + 1) % photos.length)}>›</button>
          </div>
        )}
      </div>
      {photos.length > 1 && (
        <div className="gallery-thumbnails" role="group" aria-label="Choose a photo">
          {photos.map((photo, index) => (
            <button type="button" key={photo} aria-pressed={index === active} aria-label={`Show photo ${index + 1}`} onClick={() => setActive(index)}>
              <img src={photo} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
