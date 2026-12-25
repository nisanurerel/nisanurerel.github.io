// ---------------------------------------------------------------
// OUR JARS: the only file you need to edit.
// ---------------------------------------------------------------
window.JARS = {
  // Names shown on the jars. j = blue jar with the bunny, n = pink jar with the mouse.
  names: { j: 'J', n: 'N' },

  // The two e-mail addresses you created in Firebase > Authentication.
  // They must match the ones in firestore.rules.
  emails: { j: 'j@kavanozumuz.app', n: 'n@kavanozumuz.app' },

  // The first year of the jars.
  firstYear: 2027,

  // true: the notes of week 1 can go in before 1 January.
  startEarly: true,

  // Paste your own values from Firebase > Project settings > Your apps.
  // While apiKey is empty the page runs as a demo and saves nothing online.
  firebase: {
    apiKey: 'AIzaSyDi7zTgjChxiThpInaMck5iE9FV6ZBgaa4',
    authDomain: 'our-jar-a52b3.firebaseapp.com',
    projectId: 'our-jar-a52b3',
    appId: '1:544426389228:web:e875da701748fe6b07ffc9'
  }
};
