/*
  YOUR ARTWORKS
  -------------
  Add one entry per piece. The first image is the thumbnail on the home grid;
  every image in the list appears in that piece's carousel, in this order.

  id      – short name used in links (letters, numbers, hyphens), e.g. "blue-field"
  title   – the work's title
  details – lines shown under the image (year, medium, size, …); any number of lines
  images  – image paths, relative to index.html
  alt     – optional short description of the work, for screen readers
*/
const WORKS = [
  { id: "untitled-one",   title: "Untitled I",          details: ["2026", "Oil on canvas", "120 × 150 cm"],
    images: ["images/work-01-1.svg", "images/work-01-2.svg", "images/work-01-3.svg"] },
  { id: "field-study",    title: "Field Study",         details: ["2026", "Acrylic on paper", "40 × 30 cm"],
    images: ["images/work-02-1.svg"] },
  { id: "low-tide",       title: "Low Tide",            details: ["2025", "Oil on linen", "100 × 100 cm"],
    images: ["images/work-03-1.svg", "images/work-03-2.svg", "images/work-03-3.svg", "images/work-03-4.svg"] },
  { id: "evening-room",   title: "Evening Room",        details: ["2025", "Oil on board", "50 × 70 cm"],
    images: ["images/work-04-1.svg", "images/work-04-2.svg"] },
  { id: "small-hours",    title: "Small Hours",         details: ["2025", "Gouache on paper", "21 × 29.7 cm"],
    images: ["images/work-05-1.svg"] },
  { id: "the-garden",     title: "The Garden",          details: ["2025", "Oil on canvas", "160 × 200 cm"],
    images: ["images/work-06-1.svg", "images/work-06-2.svg", "images/work-06-3.svg"] },
  { id: "hill-song",      title: "Hill Song",           details: ["2024", "Oil and wax on canvas", "90 × 120 cm"],
    images: ["images/work-07-1.svg", "images/work-07-2.svg"] },
  { id: "pale-figure",    title: "Pale Figure",         details: ["2024", "Charcoal on paper", "56 × 76 cm"],
    images: ["images/work-08-1.svg"] },
  { id: "installation",   title: "Installation View",   details: ["2024", "Group exhibition, gallery name, city"],
    images: ["images/work-09-1.svg", "images/work-09-2.svg", "images/work-09-3.svg", "images/work-09-4.svg"] },
  { id: "two-stones",     title: "Two Stones",          details: ["2023", "Oil on canvas", "60 × 80 cm"],
    images: ["images/work-10-1.svg", "images/work-10-2.svg"] },
  { id: "weather",        title: "Weather",             details: ["2023", "Oil on linen", "140 × 110 cm"],
    images: ["images/work-11-1.svg", "images/work-11-2.svg", "images/work-11-3.svg"] },
  { id: "first-light",    title: "First Light",         details: ["2023", "Watercolour on paper", "30 × 40 cm"],
    images: ["images/work-12-1.svg"] },
];
