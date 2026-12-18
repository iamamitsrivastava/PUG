export const VENDING_CATEGORIES = [
  { id: 'all', label: 'All Items' },
  { id: 'snacks', label: 'Packaged Snacks' },
  { id: 'drinks', label: 'Cold Drinks' },
  { id: 'meals', label: 'Fresh Meals' },
  { id: 'healthy', label: 'Healthy Picks' },
  { id: 'essentials', label: 'Essentials' },
];

export const VENDING_ITEMS = [
  // 1. Classic Packaged Snacks
  { id: 'snk-1', code: 'A1', category: 'snacks', name: 'Classic Salted Chips', desc: 'Crispy kettle-cooked potato crisps (52g)', price: 20, color: '#eab308', badge: 'Crisp' },
  { id: 'snk-2', code: 'A2', category: 'snacks', name: 'Masala Crunch Nachos', desc: 'Tangy Indian masala tortilla chips', price: 30, color: '#ef4444', badge: 'Spicy' },
  { id: 'snk-3', code: 'A3', category: 'snacks', name: 'Choco Wafer Bar', desc: 'Triple-layer dark cocoa hazelnut wafer', price: 25, color: '#78350f', badge: 'Sweet' },
  { id: 'snk-4', code: 'A4', category: 'snacks', name: 'Cream Oreo Pack', desc: 'Vanilla creme chocolate cookies (100g)', price: 30, color: '#1d4ed8', badge: 'Classic' },

  // 2. Cold Drinks
  { id: 'drk-1', code: 'B1', category: 'drinks', name: 'Iced Cold Coffee', desc: 'Chilled espresso milk bottle (250ml)', price: 45, color: '#92400e', badge: 'Chilled' },
  { id: 'drk-2', code: 'B2', category: 'drinks', name: 'Fresh Lime Soda', desc: 'Sparkling nimbu pani refreshment (300ml)', price: 25, color: '#22c55e', badge: 'Fresh' },
  { id: 'drk-3', code: 'B3', category: 'drinks', name: 'Alphonso Mango Juice', desc: 'Real mango pulp tetra bottle (250ml)', price: 35, color: '#f97316', badge: 'Popular' },
  { id: 'drk-4', code: 'B4', category: 'drinks', name: 'Sparkling Cola Bottle', desc: 'Ice-cold classic fizz (300ml)', price: 25, color: '#dc2626', badge: 'Cold' },

  // 3. Fresh Meals
  { id: 'mel-1', code: 'C1', category: 'meals', name: 'Paneer Tikka Wrap', desc: 'Freshly packed grilled paneer roll', price: 85, color: '#ea580c', badge: 'Chef Fresh' },
  { id: 'mel-2', code: 'C2', category: 'meals', name: 'Veg Club Sandwich', desc: 'Triple-decker toasted cheese & veggie box', price: 65, color: '#16a34a', badge: 'Fresh' },
  { id: 'mel-3', code: 'C3', category: 'meals', name: 'Masala Noodle Cup', desc: 'Ready-to-brew hostel midnight noodles', price: 45, color: '#ca8a04', badge: 'Hot Pick' },
  { id: 'mel-4', code: 'C4', category: 'meals', name: 'Rajma Chawal Meal Box', desc: 'Home-style spiced kidney beans & rice', price: 95, color: '#991b1b', badge: 'Full Meal' },

  // 4. Healthy Picks
  { id: 'hlt-1', code: 'D1', category: 'healthy', name: 'Almond Protein Shake', desc: '24g whey & roasted almond smoothie (250ml)', price: 75, color: '#0284c7', badge: '24g Protein' },
  { id: 'hlt-2', code: 'D2', category: 'healthy', name: 'Fresh Fruit Bowl', desc: 'Chilled watermelon, papaya & apple pack', price: 60, color: '#10b981', badge: 'No Sugar' },
  { id: 'hlt-3', code: 'D3', category: 'healthy', name: 'Greek Berry Yogurt', desc: 'Creamy probiotic strawberry cup', price: 50, color: '#db2777', badge: 'Probiotic' },
  { id: 'hlt-4', code: 'D4', category: 'healthy', name: 'Nut & Seed Trail Mix', desc: 'Almonds, cashews, pumpkin seeds & raisins', price: 55, color: '#b45309', badge: 'Energy' },

  // 5. Everyday Essentials
  { id: 'ess-1', code: 'E1', category: 'essentials', name: 'Electrolyte ORS Drink', desc: 'Instant hydration & mineral boost pack', price: 25, color: '#0ea5e9', badge: 'Wellness' },
  { id: 'ess-2', code: 'E2', category: 'essentials', name: 'FreshMint Dental Kit', desc: 'Travel toothbrush + mini toothpaste', price: 40, color: '#06b6d4', badge: 'Daily Use' },
  { id: 'ess-3', code: 'E3', category: 'essentials', name: 'Pocket Wet Tissues', desc: 'Refreshing aloe antibacterial wipes (15s)', price: 30, color: '#14b8a6', badge: 'Hygiene' },
  { id: 'ess-4', code: 'E4', category: 'essentials', name: 'Gel Pen & Sticky Pad', desc: 'Exam-ready black gel pen + note pad', price: 35, color: '#6366f1', badge: 'Study' },
];
