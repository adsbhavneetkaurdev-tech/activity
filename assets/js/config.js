/* =====================================================================
   GUESS WHO? CHRISTMAS EDITION: GAME CONFIG
   ---------------------------------------------------------------------
   This is the ONLY file you need to edit to change the game.

   • Reorder rounds  → move a { ... } block up or down in ROUNDS.
                       Round numbers ("ROUND 3 of 9") update automatically.
   • Remove a round  → delete its { ... } block (and the comma after it).
   • Add a round     → copy an existing block of the same type and edit it.
   • Change answer   → edit the "name" inside "answers".
   • Replace a photo → overwrite the file in assets/rounds/ with the SAME
                       file name (no code change needed).

   Round types:
     "comment"  Guess the Reel: shows an Instagram screenshot, zooms into
                the comment, then types the comment out big.
                Use "comment" for text, or "commentImage" for a picture comment.
                {flag-ca} and {flag-in} insert Canadian / Indian flags.
                "zoom" = where the comment sits in the screenshot
                (x and y from 0 to 1, measured from the top-left).
     "video"    Guess the Reel: plays a video in a phone + animated stat.
     "voice"    Guess the Voice: plays an audio clip with an equalizer.
     "choice"   Guess Who?: intro text + faces A–F, wrong faces drop away.
     "finale"   Mystery Teammate: poster → curtain → face-reveal poster.

   Optional on every round:
     hints: ["first hint", "second hint"]  (host presses H to show each one)
     timerSeconds: 20                       (override the think-time length)
     answerExtra: "path/to/image.png"       (extra picture shown on the reveal)
   ===================================================================== */

window.GAME_CONFIG = {
  eventName: "Brar Mortgages Partner Appreciation Christmas Party",
  gameTitle: "Guess Who?",
  gameSubtitle: "Christmas Edition",

  timerSeconds: 15,          // default think-time countdown (T key)
  musicVolume: 0.55,         // background music level (0–1), relative to master
  startVolume: 0.9,          // master volume at start (0–1); Up/Down change it

  // Home menu: add other activities here. A tile only shows if "url" is set,
  // e.g. url: "../christmas-challenge-spinner/index.html"
  otherActivities: [
    { title: "Christmas Challenge Spinner", url: "" }
  ],

  ROUNDS: [
    {
      type: "comment",
      title: "Guess the Reel!",
      prompt: "Whose reel was this?",
      screenshot: "assets/rounds/round-01-screenshot.png",
      zoom: { x: 0.24, y: 0.585 },
      comment: "{flag-ca} – I'll ask my wife\n{flag-in} – Gharwali thale lga",
      answers: [
        { name: "Twinkle Mann",  photo: "assets/rounds/round-01-answer-1.png" },
        { name: "Gurpreet Kaur", photo: "assets/rounds/round-01-answer-2.png" }
      ],
      answerExtra: "assets/rounds/round-01-answer-reel.png"
    },
    {
      type: "voice",
      title: "Guess the Voice!",
      prompt: "Listen closely… whose voice is this?",
      audio: "assets/rounds/round-02-voice.m4a",
      answers: [
        { name: "Tabraz Sadruddin", photo: "assets/rounds/round-02-answer-1.png" }
      ]
    },
    {
      type: "comment",
      title: "Guess the Reel!",
      prompt: "Whose reel was this?",
      screenshot: "assets/rounds/round-03-screenshot.png",
      zoom: { x: 0.48, y: 0.765 },
      commentImage: "assets/rounds/round-03-comment.png",
      answers: [
        { name: "Rav Gill", photo: "assets/rounds/round-03-answer-1.png" }
      ],
      answerExtra: "assets/rounds/round-03-answer-reel.png"
    },
    {
      type: "choice",
      title: "Guess Who?",
      introLines: [
        "Punjab’s politics and Edmonton’s real estate have an interesting connection!",
        "Over there, it’s a race for the chair; over here, it’s a race to close the deal.",
        "Over there, they need public support; over here, they need clients’ trust! 😄"
      ],
      question: "Can you guess which Realtor among these faces shares a name with someone from this political story?",
      faces: [
        "assets/rounds/round-04-face-a.png",
        "assets/rounds/round-04-face-b.png",
        "assets/rounds/round-04-face-c.png",
        "assets/rounds/round-04-face-d.png",
        "assets/rounds/round-04-face-e.png",
        "assets/rounds/round-04-face-f.png"
      ],
      correctFace: "F",
      answers: [
        { name: "Sukhvir Singh", photo: "assets/rounds/round-04-face-f.png" }
      ],
      answerExtra: "assets/rounds/round-04-answer-1.png"
    },
    {
      type: "video",
      title: "Guess the Reel!",
      prompt: "Guess whose reel this is!",
      video: "assets/rounds/round-05-video.mp4",
      poster: "assets/rounds/round-05-video-poster.png",
      stat: { label: "This video has", value: 14800000, display: "14.8 MILLION", suffix: "VIEWS" },
      answers: [
        { name: "lovleenluxeliving", photo: "assets/rounds/round-05-answer-1.png" }
      ]
    },
    {
      type: "comment",
      title: "Guess the Reel!",
      prompt: "Whose reel was this?",
      screenshot: "assets/rounds/round-06-screenshot.png",
      zoom: { x: 0.5, y: 0.665 },
      comment: "Sade pIND V awe chlda hunda ik SALEDA RAAT NU 😂😂😂😂",
      answers: [
        { name: "Sahil", subtitle: "Goodwill Inspections", photo: "assets/rounds/round-06-answer-1.png" }
      ],
      answerExtra: "assets/rounds/round-06-answer-reel.png"
    },
    {
      type: "comment",
      title: "Guess the Reel!",
      prompt: "Whose reel was this?",
      screenshot: "assets/rounds/round-07-screenshot.png",
      zoom: { x: 0.22, y: 0.582 },
      comment: "Laal bhundi 😂😂😂",
      answers: [
        { name: "Love Estates", photo: "assets/rounds/round-07-answer-1.png" }
      ]
    },
    {
      type: "voice",
      title: "Guess the Voice!",
      prompt: "Listen closely… whose voice is this?",
      audio: "assets/rounds/round-08-voice.m4a",
      answers: [
        { name: "Lovepreet Singh", photo: "assets/rounds/round-08-answer-1.png" }
      ]
    },
    {
      type: "finale",
      title: "Mystery Teammate",
      prompt: "Read the clues on the poster… who is our mystery teammate?",
      poster: "assets/rounds/round-09-poster.png",
      revealPoster: "assets/rounds/round-09-answer-1.png",
      answers: [
        { name: "Jassi Chahal", photo: "assets/rounds/round-09-answer-1.png" }
      ]
    }
  ]
};
