// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const LASTFM_USER = "zerosandones217";
export const LISTENBRAINZ_USER = "zerosandones217";
// Update both each January: the list's URL slug and the yearly reading goal's ID
export const HARDCOVER_LIST_SLUG = "2027";
export const HARDCOVER_GOAL_ID = 198276;
export const HARDCOVER_USER_ID = 28090;

export const EXTERNAL_WRITING = [
  {
    href: "https://serieseight.com/journal/technical-debt",
    label: "4 ways to reduce technical debt during front-end dev",
  },
  {
    href: "https://serieseight.com/journal/hey-all-day-2024",
    label: "The biggest things we learned at Hey! All Day 2024",
  },
];

export const PRIMARY_NAVIGATION = [
  {
    href: "/writing",
    label: "Writing",
  },
  {
    href: "/notes",
    label: "Notes",
  },
  {
    href: "/about",
    label: "About",
  },
];

export const SECONDARY_NAVIGATION = [
  {
    href: "/now",
    label: "Now",
  },
  {
    href: "/books",
    label: "Reading",
  },
  {
    href: "/music",
    label: "Music",
  },
];

/** Combined for footer and any flat nav consumers */
export const MAIN_NAVIGATION = [
  ...PRIMARY_NAVIGATION,
  ...SECONDARY_NAVIGATION,
];

export const EXTERNAL_NAVIGATION = [
  {
    href: "https://github.com/dominickjay",
    label: "GitHub",
    icon: "github",
  },
  {
    href: "https://linkedin.com/in/dominickjay/",
    label: "LinkedIn",
    icon: "linkedin",
  },
  {
    href: "https://bsky.app/profile/dominickjay.com",
    label: "Bluesky",
    icon: "bluesky",
  },
  {
    href: `https://last.fm/user/${LASTFM_USER}`,
    label: "Last.fm",
    icon: "lastfm",
  },
  {
    href: "https://mastodon.social/@dominickjay",
    label: "Mastodon",
    icon: "mastodon",
  },
];
export const SITE_TITLE = "Dom Jay | Developer & Writer";
export const SITE_DESCRIPTION =
  "CSS, JavaScript, and the web platform - written honestly, published impatiently, and updated whenever guilt kicks in.";
export const SITE_TAGLINE = "Leave it better than you found it";
export const CURRENT_POSITION = "Front-End Developer";
export const CURRENT_COMPANY = "Series Eight";
export const ABOUT_INTRO = `Hi, I'm Dom, a [${CURRENT_POSITION}] from Plymouth, UK.`;

export const ABOUT_COMPANIES = [
  {
    label: "Series Eight",
    date: "2022 - Present",
    jobTitle: "Front-End Developer",
  },
  { label: "Rowe IT", date: "2019 - 2022", jobTitle: "Software Developer" },
  {
    label: "GOSS Interactive",
    date: "2017 - 2019",
    jobTitle: "Creative Developer",
  },
  {
    label: "n9 Design",
    date: "2016 - 2017",
    jobTitle: "Junior Front-End Developer",
  },
  {
    label: "Logo CCP",
    date: "2015 - 2016",
    jobTitle: "Junior Front-End Developer",
  },
];

export const PROFILE_IMAGES = [
  {
    src: "/images/profile-image.png",
    alt: "My current professional headshot, representing my present self",
  },
  {
    src: "/images/kid-image.png",
    alt: "A young version of me, showing my early years and development",
  },
];

export const TESTIMONIALS = [
  {
    id: "testimonial-6",
    name: "Nate Holland",
    role: "Senior Designer",
    company: "Series Eight",
    description:
      "<p><div>Working with Dom is always a pleasure. He’s </div><strong>incredibly knowledgeable</strong><div>,</div> <strong>calm under pressure</strong><div>, and always willing to go the extra mile to get things right. As a designer, it’s</div> <strong>refreshing</strong> <div>to work with a developer who really understands the intent behind designs and executes them flawlessly. Couldn’t recommend him more.</div>",
  },
  {
    id: "testimonial-5",
    name: "Kieran Halford",
    role: "Project Manager",
    company: "Series Eight",
    description:
      "<div>Dom is one of the most reliable front-end developers I know and consistently delivers</div> <strong>high-quality work</strong><div>. Beyond his technical ability, what really stands out is how clearly he communicates - he has a great way of explaining complex technical concepts in a way that’s easy for non-technical stakeholders to understand. He works well with both clients and internal teams, sets expectations clearly, and is</div> <strong>dependable</strong><div> from start to finish. A genuinely strong developer and a pleasure to work with.</div>",
  },
  {
    id: "testimonial-4",
    name: "Tristan Young",
    role: "Apprentice Software Engineer",
    company: "Rowe IT",
    description:
      "<div>Dom was a great line manager. He would always check up on me and would try his hardest to address any issues or answer any questions I may have.</div> <strong>Great person to work with</strong><div>.</div>",
  },
  {
    id: "testimonial-3",
    name: "Terri Lamerton",
    role: "Principal Technical Consultant",
    company: "Rowe IT",
    description:
      "<div>I have worked with Dom for a couple of years now and always found him</div> <strong>friendly</strong> <div>and easy to work with. Several times during the time we worked together he was given tasks that required learning new skills and each time he</div> <strong>rose to the challenge</strong><div>.</div>",
  },
  {
    id: "testimonial-2",
    name: "Ben Saul",
    role: "Managing Director",
    company: "Knowthis",
    description:
      "<div>Dom is a</div> <strong>pleasure to have around</strong><div>. A</div> <strong>friendly, passionate, motivated individual</strong> <div>who will stop at nothing to help if needed. Dom is a self driven guy who works equally well on his own as he does as part of a team. He is always looking for better ways to create solutions to problems and is great at dissecting code to create</div> <strong>innovative creative</strong><div>. Highly recommended.</div>",
  },
  {
    id: "testimonial-1",
    name: "Nick Warren",
    role: "Owner",
    company: "N9 Design",
    description:
      "During Dom's time with us at N9 Design, he delivered on every task thrown at him. He fitted in really well within our team and wasn't phased by our need for a very mixed skill-set, including full tech' responsibility on projects. Dom brings an air of calm and can-do with him and will be an asset to any team.",
  },
];
