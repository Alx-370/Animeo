
import {localDay} from './daily.js?v=13.17';
import {atVet, isDeceased, isUnavailable} from './health.js?v=13.17';
import {NEEDS, update} from './pet.js?rev=paliers';
import {KITCHEN_EXTENSION} from './catalog.js?v=13.17';
import {careGain} from './levels.js';

/**
 * Effets nutritionnels d'une recette.
 *
 * @typedef {object} KitchenEffects
 * @property {number} [food]
 * @property {number} [water]
 * @property {number} [play]
 */

/**
 * Recette disponible dans la cuisine.
 *
 * @typedef {object} KitchenRecipe
 * @property {string} id
 * @property {string} species
 * @property {string} name
 * @property {string[]} ingredients
 * @property {KitchenEffects} effects
 * @property {number} price
 * @property {string} [artwork]
 */

/** @type {KitchenRecipe[]} */
const RECIPES = [
 {
  id: 'chicken',
  species: 'cat',
  name: 'Poulet effiloché',
  ingredients: ['Poulet cuit', 'Eau'],
  effects: {food: 24, play: 8},
  price: 4
 },
 {
  id: 'fish-broth',
  species: 'cat',
  name: 'Bouillon de poisson',
  ingredients: ['Eau', 'Poisson cuit'],
  effects: {food: 16, water: 22},
  price: 5
 },
 {
  id: 'turkey',
  species: 'dog',
  name: 'Dinde aux carottes',
  ingredients: ['Dinde cuite', 'Carotte cuite'],
  effects: {food: 28, play: 8},
  price: 5
 },
 {
  id: 'chicken-rice',
  species: 'dog',
  name: 'Mijoté de poulet et riz',
  ingredients: ['Riz cuit', 'Poulet cuit', 'Eau'],
  effects: {food: 23, water: 14},
  price: 5
 },
 {
  id: 'hay-carrot',
  species: 'pony',
  name: 'Foin et carotte',
  ingredients: ['Foin', 'Carotte'],
  effects: {food: 25, play: 9},
  price: 4
 },
 {
  id: 'soaked-fibres',
  species: 'pony',
  name: 'Fibres trempées à la pomme',
  ingredients: ['Eau', 'Fibres de luzerne', 'Pomme'],
  effects: {food: 19, water: 16},
  price: 5
 },
 {
  id: 'rabbit-hay-carrot',
  species: 'rabbit',
  name: 'Foin et rondelles de carotte',
  ingredients: ['Foin', 'Carotte'],
  effects: {food: 25, play: 9},
  price: 4,
  artwork: 'hay-carrot'
 },
 {
  id: 'rabbit-hay-apple',
  species: 'rabbit',
  name: 'Foin humide aux éclats de pomme',
  ingredients: ['Eau', 'Foin', 'Pomme'],
  effects: {food: 19, water: 16},
  price: 5,
  artwork: 'soaked-fibres'
 }
];

export const MIX_COUNT = 3;

/**
 * Retourne les recettes adaptées à une espèce.
 *
 * @param {string} species
 * @returns {KitchenRecipe[]}
 */
export function recipesFor(species) {
 return RECIPES.filter(recipe => recipe.species === species);
}

/**
 * Recherche une recette par son identifiant.
 *
 * @param {string} id
 * @returns {KitchenRecipe | undefined}
 */
export const recipeById = id =>
    RECIPES.find(recipe => recipe.id === id);

/**
 * Normalise les données sauvegardées de la cuisine.
 *
 * @param {object | null | undefined} value
 * @param {Set<string>} petIds
 * @returns {object | null}
 */
export function normalizeKitchen(value, petIds) {
 if (
     !value ||
     !Number.isSafeInteger(value.spent) ||
     value.spent < 0
 ) {
  return null;
 }

 const meals = Object.fromEntries(
     Object.entries(value.meals ?? {}).filter(([id, meal]) =>
         petIds.has(id) &&
         Number.isSafeInteger(meal?.day) &&
         meal.day >= 0 &&
         meal.day < 4000000 &&
         recipeById(meal.recipe)
     )
 );

 return {
  spent: Math.min(value.spent, 1e9),
  meals
 };
}

/**
 * Vérifie si un compagnon peut recevoir un repas.
 *
 * @param {object} house - État de la propriété.
 * @param {object | null | undefined} pet - Compagnon sélectionné.
 * @param {KitchenRecipe | null} [recipe=null] - Recette sélectionnée.
 * @param {number} [now=Date.now()] - Horodatage actuel.
 * @returns {string} Motif du blocage ou chaîne vide.
 */
export function kitchenBlock(
    house,
    pet,
    recipe = null,
    now = Date.now()
) {
 if (!house?.kitchen) {
  if ((house?.expansion ?? 0) < KITCHEN_EXTENSION.expansion) {
   return 'Débloque la Salle de jeux pour pouvoir construire la cuisine.';
  }

  return 'Construis la cuisine dans Boutique → Propriété et famille pour ' +
      KITCHEN_EXTENSION.price + ' pts.';
 }

 if (!pet) {
  return 'Choisis un compagnon pour cuisiner.';
 }

 if (atVet(pet)) {
  return pet.name +
      ' est chez le vétérinaire. Attends son retour pour cuisiner.';
 }

 if (isDeceased(pet)) {
  return 'Choisis un autre compagnon pour cuisiner.';
 }

 if (pet.resting) {
  return pet.name +
      ' fait la sieste. Réessaie à son réveil.';
 }

 if (house.kitchen.meals[pet.id]?.day >= localDay(now)) {
  return pet.name +
      ' a déjà mangé un plat aujourd’hui. Tu pourras cuisiner pour lui à partir de minuit.';
 }

 if (!recipe) {
  return '';
 }

 if (recipe.species !== pet.species) {
  return 'Ce plat est prévu pour une autre espèce.';
 }

 if (house.wallet < recipe.price) {
  const missing = recipe.price - house.wallet;

  return 'Il te manque ' +
      missing +
      (missing === 1 ? ' point' : ' points') +
      ' pour préparer ce plat.';
 }

 const needs = Object.keys(recipe.effects);

 if (needs.every(key => pet.needs[key] >= 100)) {
  return 'Les jauges améliorées par ce plat sont pleines (' +
      needs.map(key => NEEDS[key][0].toLowerCase()).join(', ') +
      ').';
 }

 return '';
}

/**
 * Termine la préparation et sert le repas au compagnon.
 *
 * @param {object} house - État de la propriété.
 * @param {object} preparation - État de la préparation.
 * @param {number} [now=Date.now()] - Horodatage actuel.
 * @returns {{message: string, gains: Object<string, number>}}
 * @throws {Error} Si la préparation est invalide ou bloquée.
 */
export function serveMeal(
    house,
    preparation,
    now = Date.now()
) {
 const pet = house.pets.find(companion =>
     companion.id === preparation?.petId &&
     companion.id === house.activeId
 );

 const recipe = recipeById(preparation?.recipe);

 if (
     !recipe ||
     preparation.mixed !== MIX_COUNT ||
     !Array.isArray(preparation.ingredients) ||
     preparation.ingredients.length !== recipe.ingredients.length ||
     recipe.ingredients.some(
         (ingredient, index) =>
             ingredient !== preparation.ingredients[index]
     )
 ) {
  throw new Error(
      'Termine la préparation du plat avant de le servir.'
  );
 }

 if (pet && !isUnavailable(pet)) {
  update(pet, now, house.equipped);
 }

 const blocked = kitchenBlock(house, pet, recipe, now);

 if (blocked) {
  throw new Error(blocked);
 }

 /** @type {Object<string, number>} */
 const gains = {};

 for (const [key, amount] of Object.entries(recipe.effects)) {
  const before = pet.needs[key];

  pet.needs[key] = Math.min(100, before + careGain(pet,amount));
  gains[key] = pet.needs[key] - before;
 }

 house.wallet -= recipe.price;
 house.kitchen.spent += recipe.price;

 house.kitchen.meals[pet.id] = {
  day: localDay(now),
  recipe: recipe.id
 };

 pet.log = pet.name + ' a mangé « ' + recipe.name + ' ».';

 return {
  message: pet.log,
  gains
 };
}

/**
 * Synchronise les repas terminés entre plusieurs onglets
 * afin d'éviter les doubles paiements et les anciennes sauvegardes.
 *
 * @param {object} house - État actuel de la propriété.
 * @param {object | null | undefined} stored - État sauvegardé.
 * @param {number} [now=Date.now()] - Horodatage actuel.
 * @returns {void}
 */
export function mergeKitchen(
    house,
    stored,
    now = Date.now()
) {
 if (
     !stored?.kitchen ||
     !house.daily ||
     stored.daily?.family !== house.daily.family
 ) {
  return;
 }

 const previous = normalizeKitchen(
     stored.kitchen,
     new Set(house.pets.map(pet => pet.id))
 );

 if (!previous) {
  return;
 }

 const current = house.kitchen ?? {
  spent: 0,
  meals: {}
 };

 house.wallet = Math.max(
     0,
     house.wallet - Math.max(
         0,
         previous.spent - current.spent
     )
 );

 current.spent = Math.max(
     current.spent,
     previous.spent
 );

 for (const [id, meal] of Object.entries(previous.meals)) {
  if (current.meals[id]?.day >= meal.day) {
   continue;
  }

  current.meals[id] = meal;

  if (meal.day !== localDay(now)) {
   continue;
  }

  const pet = house.pets.find(
      companion => companion.id === id
  );

  const persisted = stored.pets.find(
      companion => companion.id === id
  );

  const recipe = recipeById(meal.recipe);

  if (
      pet &&
      recipe &&
      persisted?.needs &&
      pet.species === recipe.species
  ) {
   for (const key of Object.keys(recipe.effects)) {
    const saved = persisted.needs[key];

    if (Number.isFinite(saved)) {
     pet.needs[key] = Math.max(
         pet.needs[key],
         Math.min(100, saved)
     );
    }
   }
  }
 }

 house.kitchen = current;
}
