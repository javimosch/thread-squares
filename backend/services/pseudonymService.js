const adjectives = [
  'Blue', 'Red', 'Silver', 'Golden', 'Quiet',
  'Swift', 'Bright', 'Dark', 'Wild', 'Calm',
  'Gentle', 'Bold', 'Wise', 'Noble', 'Free',
  'Warm', 'Cool', 'Soft', 'Strong', 'Pure'
];

const nouns = [
  'Sparrow', 'Wolf', 'River', 'Mountain', 'Pine',
  'Oak', 'Fox', 'Owl', 'Bear', 'Eagle',
  'Falcon', 'Deer', 'Tiger', 'Lynx', 'Heron',
  'Coral', 'Storm', 'Wind', 'Cloud', 'Stone'
];

const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];

const generatePseudonym = () => {
  return `${randomItem(adjectives)} ${randomItem(nouns)}`;
};

const generateUniquePseudonym = (existingNames) => {
  const existing = new Set(existingNames);
  let attempts = 0;
  let name = generatePseudonym();
  
  while (existing.has(name) && attempts < 50) {
    name = generatePseudonym();
    attempts++;
  }
  
  if (existing.has(name)) {
    name = `${name} ${Math.floor(Math.random() * 100)}`;
  }
  
  return name;
};

module.exports = {
  generatePseudonym,
  generateUniquePseudonym
};
