/**
 * Menu catalogue — the default (bundled) menu. Since Sprint 2 it is the FULL catalogue (64 items).
 *
 * This file is only the *seed/fallback*: once the merchant publishes from /merchant, the live menu is read from
 * storage (api/menu) and this file is used only if that is unavailable.
 *
 * Fields: isActive = visible on the menu · isAvailable = in stock today (false → "Sold out") ·
 *         imageStyle is legacy metadata; every dish is presented with the same full-bleed cover crop.
 * Dishes with `image: "menu/placeholder.svg"` show the pastel category-icon tile until a real photo is added (console, or `npm run photos:curate`).
 * `image` is a path under /public (e.g. "menu/party-jollof-rice.png") or an absolute https URL.
 * Run `npm run images:migrate` once to copy the 8 bundled photos from src/assets/images to public/menu.
 */

export const CATEGORIES = [
  { name: "Meals", icon: "meals" },
  { name: "Protein", icon: "protein" },
  { name: "Starters", icon: "starters" },
  { name: "Bites", icon: "bites" },
  { name: "Beverages", icon: "beverages" },
  { name: "Soups", icon: "soups" },
];

export const MENU_ITEMS = [
  { id: 36, category: "Meals", name: "Basmati Fried Rice", price: 3500, description: "Premium long-grain Basmati stir-fry.", image: "menu/basmati-fried-rice.png", imageStyle: "cutout", featured: true, isActive: true, isAvailable: true },
  { id: 3, category: "Beverages", name: "Classic Arabian Blend", price: 3000, description: "Heritage spice infusion with cardamom.", image: "menu/classic-arabian-blend.jpg", imageStyle: "photo", featured: true, isActive: true, isAvailable: true },
  { id: 1, category: "Meals", name: "Party Jollof Rice", price: 1500, description: "Signature smoky party jollof with grilled beef.", image: "menu/party-jollof-rice.png", imageStyle: "cutout", featured: true, isActive: true, isAvailable: true },
  { id: 2, category: "Protein", name: "Isi-ewu", price: 6000, description: "Traditional spicy goat head delicacy.", image: "menu/isi-ewu.jpg", imageStyle: "photo", featured: true, isActive: true, isAvailable: true },
  { id: 12, category: "Starters", name: "Spiced Meat Samosa", price: 1500, description: "Crispy pastry filled with spiced minced meat.", image: "menu/spiced-meat-samosa.png", imageStyle: "cutout", featured: false, isActive: true, isAvailable: true },
  { id: 14, category: "Starters", name: "Puff Puff", price: 1500, description: "Classic Nigerian sweet fried dough balls.", image: "menu/puff-puff.png", imageStyle: "cutout", featured: false, isActive: true, isAvailable: true },
  { id: 19, category: "Bites", name: "6' Personal Pizza", price: 12000, description: "Personal size pizza loaded with cheese.", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 21, category: "Bites", name: "Chicken Shawarma", price: 3500, description: "Creamy Chicken shawarma with Single Sausage.", image: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 25, category: "Bites", name: "Chicken Caesar Salad", price: 7000, description: "Fresh greens, grilled chicken breast, and croutons.", image: "menu/chicken-caesar-salad.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 48, category: "Meals", name: "Yam and Egg Sauce", price: 3000, description: "Boiled yam paired with savory egg sauce.", image: "menu/yam-and-egg-sauce.png", imageStyle: "cutout", featured: false, isActive: true, isAvailable: true },
  { id: 51, category: "Protein", name: "Bistro Chicken Wings", price: 5000, description: "Succulent grilled wings in bistro glaze.", image: "menu/chicken-wings.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 62, category: "Soups", name: "Egusi Soup", price: 500, description: "Traditional rich and loaded melon soup.", image: "menu/egusi-soup.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 4, category: "Beverages", name: "Double Root (1L)", price: 3500, description: "Powerful herbal blend for vitality and wellness.", image: "menu/double-root.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 5, category: "Beverages", name: "Ginger, Lemon & Cinnamon Tea", price: 2000, description: "Zesty, spicy, and soothing aromatic tea.", image: "menu/ginger-tea.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 6, category: "Beverages", name: "Arabian Tea (1/2L)", price: 1500, description: "A smaller portion of our signature spice tea.", image: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 7, category: "Beverages", name: "Arabian Double", price: 2000, description: "Extra strength Arabian blend for the bold.", image: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 8, category: "Beverages", name: "Pure Honey (1L)", price: 10000, description: "Organic, undiluted locally sourced honey.", image: "menu/pure-honey.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 9, category: "Beverages", name: "Date Powder", price: 30000, description: "Natural sweetener alternative made from premium dates.", image: "menu/dates.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 10, category: "Beverages", name: "Arabian Tea Pack", price: 6000, description: "Take home the Jay's experience. DIY Tea pack.", image: "menu/tea-leaves.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 11, category: "Beverages", name: "Maca Root Pack", price: 6000, description: "Raw Maca root powder supplement.", image: "menu/maca-root.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 13, category: "Starters", name: "Spring Roll", price: 3000, description: "Crispy rolls filled with fresh vegetables and meat.", image: "menu/spring-rolls.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 15, category: "Bites", name: "Fish Roll", price: 1000, description: "Flaky pastry rolled with a savory fish filling.", image: "menu/fish-roll.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 16, category: "Bites", name: "Doughnut", price: 500, description: "Soft, fluffy, sugar-glazed classic doughnut.", image: "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 17, category: "Bites", name: "Palmia", price: 500, description: "Crunchy, heart-shaped caramelized puff pastry.", image: "menu/palmiers.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 18, category: "Bites", name: "Meat Pie", price: 1000, description: "Rich minced meat and potato filling in a buttery crust.", image: "menu/meat-pie.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 20, category: "Bites", name: "12' Pizza", price: 15000, description: "Large family-sized pizza with the cheesiest pull.", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 22, category: "Bites", name: "Chicken Shawarma (DS)", price: 4000, description: "Loaded Chicken shawarma with Double Sausage.", image: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 23, category: "Bites", name: "Beef Shawarma", price: 4500, description: "Tender spiced beef strips wrapped in flatbread.", image: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 24, category: "Bites", name: "Combo Shawarma", price: 6000, description: "The ultimate mix of juicy chicken and beef.", image: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 26, category: "Bites", name: "Coleslaw", price: 1000, description: "Freshly shredded cabbage and carrots in creamy dressing.", image: "menu/coleslaw.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 27, category: "Bites", name: "Vegetable Salad", price: 6000, description: "A healthy mix of fresh garden vegetables.", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 28, category: "Meals", name: "Moi-Moi", price: 3000, description: "Rich steamed bean pudding garnished with egg/fish.", image: "menu/moi-moi.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 29, category: "Meals", name: "Noodles", price: 2000, description: "Stir-fried noodles with signature spices.", image: "https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 30, category: "Meals", name: "Garnished Noodles", price: 3500, description: "Noodles stir-fried with vegetables and proteins.", image: "https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 31, category: "Meals", name: "Fried Rice", price: 1500, description: "Classic Nigerian fried rice with mixed veggies.", image: "menu/fried-rice.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 32, category: "Meals", name: "Coconut Rice", price: 2000, description: "Rice slow-cooked in fresh, rich coconut milk.", image: "https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 33, category: "Meals", name: "Local Rice", price: 3000, description: "Traditional Ofada-style rice with distinct aroma.", image: "menu/ofada-rice.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 34, category: "Meals", name: "Beans", price: 1500, description: "Soft, honey beans cooked to perfection.", image: "menu/beans.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 35, category: "Meals", name: "Plantain", price: 1000, description: "Sweet fried plantain (Dodo).", image: "menu/fried-plantain.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 37, category: "Meals", name: "Spaghetti", price: 3500, description: "Spaghetti in a rich, spicy tomato sauce.", image: "menu/spaghetti.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 38, category: "Meals", name: "Gizz Dodo", price: 4000, description: "Spicy mix of gizzards and fried plantains.", image: "menu/gizz-dodo.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 39, category: "Meals", name: "Chips & Omelette", price: 3500, description: "Fried potato chips served with a farm-fresh omelette.", image: "menu/chips-omelette.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 40, category: "Meals", name: "Porridge Yam", price: 3000, description: "Asaro - Yam cooked in a rich palm oil sauce.", image: "menu/porridge-yam.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 41, category: "Meals", name: "Masa", price: 1000, description: "Traditional Northern rice cakes, pan-fried.", image: "menu/masa.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 42, category: "Meals", name: "Pounded Yam", price: 1200, description: "Smooth, stretchy pounded yam.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 43, category: "Meals", name: "Semo", price: 1000, description: "Soft Semovita swallow.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 44, category: "Meals", name: "Amala", price: 1000, description: "Classic Amala made by pros.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 45, category: "Meals", name: "Fufu", price: 1000, description: "Fresh Fufu with the best soups in Town.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 46, category: "Meals", name: "Garri", price: 1000, description: "Eba - with the right consistency.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 47, category: "Meals", name: "Yam Stick", price: 1500, description: "Fried yam batons, crispy on the outside.", image: "menu/yam-stick.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 49, category: "Meals", name: "Eggs", price: 400, description: "Boiled or fried egg.", image: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 50, category: "Protein", name: "Smoky Goat Pepper Soup", price: 3000, description: "Slow-simmered broth with tender smoked goat.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 52, category: "Protein", name: "Full Chicken", price: 20000, description: "Whole grilled chicken from the flaming grills.", image: "https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 53, category: "Protein", name: "Portion O' Chicken", price: 6000, description: "A generous serving of fried or grilled chicken.", image: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 54, category: "Protein", name: "Goat Meat", price: 1500, description: "Tender, seasoned goat meat.", image: "menu/goat-meat.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 55, category: "Protein", name: "Beef", price: 1500, description: "Succulent fried beef piece.", image: "menu/beef.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 56, category: "Protein", name: "Portion of Beef/Goat", price: 4500, description: "A bowl of assorted savory meats.", image: "menu/assorted-meat.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 57, category: "Protein", name: "Turkey", price: 6000, description: "Fried or grilled turkey wings.", image: "menu/turkey.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 58, category: "Protein", name: "Cat Fish (Portion)", price: 1000, description: "Fresh catfish slice in sauce.", image: "menu/catfish.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 59, category: "Protein", name: "Croaker Fish", price: 4000, description: "Whole grilled or fried croaker.", image: "https://images.unsplash.com/photo-1594041680534-e8c8cdebd659?auto=format&fit=crop&q=80&w=800", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 60, category: "Protein", name: "Nkwobi", price: 10000, description: "Spicy cow foot delicacy in native sauce.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 61, category: "Protein", name: "Vegetable Chicken", price: 20000, description: "Chicken stir-fry with mixed vegetables.", image: "menu/vegetable-chicken.jpg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 63, category: "Soups", name: "Vegetable Soup", price: 1500, description: "Nutritious Edikang Ikong style soup.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
  { id: 64, category: "Soups", name: "White Soup", price: 2000, description: "Ofe Nsala - Spicy traditional soup.", image: "menu/placeholder.svg", imageStyle: "photo", featured: false, isActive: true, isAvailable: true },
];
