/* Guest-only build: occasion looks only. The squares live in the app. */
(function (root) {
  var data = {
 "LEVELS": [
  {
   "n": 1,
   "name": "Sweet & Silly",
   "short": "Sweet",
   "note": "Safe for Grandma."
  },
  {
   "n": 2,
   "name": "Lovingly Sarcastic",
   "short": "Sarcastic",
   "note": "Grandma will laugh, eventually."
  },
  {
   "n": 3,
   "name": "Absolutely Ruthless",
   "short": "Ruthless",
   "note": "Grandma should not see this."
  }
 ],
 "MOVES": {},
 "TAGLINE": "You can't choose your family. But you can absolutely bet on their behavior.",
 "OCCASIONS": [
  {
   "id": "christmas",
   "label": "Christmas",
   "title": "Have Yourself a Merry Little Meltdown",
   "crowd": "family",
   "ornament": "holly",
   "colors": {
    "paper": "#F6EEDC",
    "paper2": "#EEE2C6",
    "a": "#9E1B32",
    "b": "#1F4D3A",
    "gold": "#B8892E",
    "ink": "#2B2420"
   },
   "free": "Someone says “This is the LAST year I’m hosting.”",
   "squares": []
  },
  {
   "id": "thanksgiving",
   "label": "Thanksgiving",
   "title": "Thanks for the Dysfunction",
   "crowd": "family",
   "ornament": "leaf",
   "colors": {
    "paper": "#F5EBD8",
    "paper2": "#ECDDC2",
    "a": "#B5531C",
    "b": "#5B3A1E",
    "gold": "#C9962B",
    "ink": "#2E2216"
   },
   "free": "The turkey is declared “a little dry.”",
   "squares": []
  },
  {
   "id": "office",
   "label": "Office party",
   "title": "Mandatory Fun Bingo",
   "crowd": "team",
   "ornament": "pennant",
   "colors": {
    "paper": "#F3EDE0",
    "paper2": "#E8DFCC",
    "a": "#D4572A",
    "b": "#1E3A5F",
    "gold": "#E0A93B",
    "ink": "#1F232B"
   },
   "free": "Someone asks “Is this mandatory?”",
   "squares": []
  },
  {
   "id": "meeting",
   "label": "Meetings",
   "title": "This Meeting Could Have Been an Email",
   "crowd": "team",
   "ornament": "cup",
   "colors": {
    "paper": "#F1EEE6",
    "paper2": "#E4E0D4",
    "a": "#C2453A",
    "b": "#2F4858",
    "gold": "#7E9AA3",
    "ink": "#1E2328"
   },
   "free": "Someone says “You’re on mute.”",
   "squares": []
  },
  {
   "id": "wedding",
   "label": "Wedding",
   "title": "Til Bingo Do Us Part",
   "crowd": "wedding",
   "ornament": "rings",
   "colors": {
    "paper": "#F7F0E8",
    "paper2": "#EFE3D8",
    "a": "#A8506A",
    "b": "#5F7559",
    "gold": "#B8955A",
    "ink": "#2C2326"
   },
   "free": "Someone cries before the vows even start.",
   "squares": []
  },
  {
   "id": "reunion",
   "label": "Family reunion",
   "title": "Reunited and It Feels So Loud",
   "crowd": "family",
   "ornament": "sun",
   "colors": {
    "paper": "#F5EEDD",
    "paper2": "#EADFC6",
    "a": "#C8603A",
    "b": "#2E6E6A",
    "gold": "#D9A441",
    "ink": "#26221C"
   },
   "free": "“Now, how exactly are we related?”",
   "squares": []
  },
  {
   "id": "birthday",
   "label": "Birthday",
   "title": "Another Year, Same Chaos",
   "crowd": "family",
   "ornament": "balloon",
   "colors": {
    "paper": "#F7EFE3",
    "paper2": "#EDE2D0",
    "a": "#C7395F",
    "b": "#2D5D8A",
    "gold": "#E0A93B",
    "ink": "#272229"
   },
   "free": "Happy Birthday is sung off-key.",
   "squares": []
  },
  {
   "id": "bachelorette",
   "label": "Bachelorette",
   "title": "Last Fling Before the Ring",
   "crowd": "friends",
   "ornament": "champagne",
   "colors": {
    "paper": "#F8EFEA",
    "paper2": "#F0E0DA",
    "a": "#B23A6B",
    "b": "#4B2142",
    "gold": "#C9A24D",
    "ink": "#2A1F26"
   },
   "free": "The bride says “I’m not drinking much tonight.”",
   "squares": []
  },
  {
   "id": "girlsnight",
   "label": "Girls’ night out",
   "title": "One More Round, Ladies",
   "crowd": "friends",
   "ornament": "cocktail",
   "colors": {
    "paper": "#F6EEE6",
    "paper2": "#ECDFD3",
    "a": "#C8434E",
    "b": "#2B3A67",
    "gold": "#E0A84A",
    "ink": "#24212A"
   },
   "free": "“Okay, one more drink and then I’m going home.”",
   "squares": []
  },
  {
   "id": "vacation",
   "label": "Family vacation",
   "title": "Are We Having Fun Yet?",
   "crowd": "family",
   "ornament": "palm",
   "colors": {
    "paper": "#F5EFE0",
    "paper2": "#EADFC8",
    "a": "#D0643A",
    "b": "#1F6F78",
    "gold": "#E2AE48",
    "ink": "#22262A"
   },
   "free": "“I need a vacation from this vacation.”",
   "squares": []
  },
  {
   "id": "roadtrip",
   "label": "Road trip",
   "title": "Are We There Yet?",
   "crowd": "family",
   "ornament": "car",
   "colors": {
    "paper": "#F4EDDF",
    "paper2": "#E8DDC6",
    "a": "#B9542F",
    "b": "#3B5A40",
    "gold": "#D9A13B",
    "ink": "#26231E"
   },
   "free": "“Are we there yet?”",
   "squares": []
  }
 ]
};
  if (typeof module !== "undefined" && module.exports) module.exports = data;
  else root.BingoSquares = data;
})(this);
