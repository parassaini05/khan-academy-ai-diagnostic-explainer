import type { Question } from "@/lib/diagnostic/types";

/**
 * Demonstration seed data only (NCERT Grade 9 Circles).
 * The application itself is completely domain-agnostic and reads only the
 * generic Question schema.
 */
export const SAMPLE_QUESTIONS: Question[] = [
  {
    id: "q1-hexagon-central-angle",
    subject: "Mathematics",
    grade: "Grade 9",
    topic: "Circles",
    course: "Class 9 Math (NCERT)",
    unit: "Circles",
    lesson: "Angles subtended by a chord at the centre",
    skill: "Central angles of regular polygons",
    type: "open_ended",
    prompt:
      "A regular hexagon has been drawn inside a circle with each of its corners on the circumference. How many degrees does one side of the hexagon subtend at the centre of the circle?",
    conceptSummary:
      "All angles around the centre of a circle add up to 360°. Because a regular hexagon has 6 equal sides, drawing radii from the centre to each vertex creates 6 congruent central angles that divide 360° equally.",
    correctAnswer: "60",
    acceptedAnswers: ["60", "60°", "60 deg", "60 degree", "60 degrees"],
    unitSymbol: "°",
    unitLabel: "degrees",
    hints: [
      {
        id: "q1-h1",
        label: "Hint 1",
        content:
          "Imagine drawing line segments (radii) from the centre of the circle to each corner of the regular hexagon. How many equal angles meet at the centre?",
      },
      {
        id: "q1-h2",
        label: "Hint 2",
        content:
          "A full turn around the centre of a circle measures 360°. Divide that full turn equally by the number of sides in a regular hexagon.",
      },
    ],
    videoUrl:
      "https://www.khanacademy.org/math/ncert-class-9/x2757d6348a04b24e:circles-ncert-new/x2757d6348a04b24e:angle-subtended-by-a-chord-of-a-circle/v/proof-equal-chords-subtend-equal-angles",
    videoTitle: "Watch: Proof: Equal chords subtend equal angles",
    remediationVideoUrl:
      "https://www.khanacademy.org/math/geometry-home/geometry-shapes/angles-with-polygons/v/sum-of-the-exterior-angles-of-convex-polygon",
    remediationVideoTitle: "Watch: 360° & Polygon Angles",
  },
  {
    id: "q2-chord-central-angle-mcq",
    subject: "Mathematics",
    grade: "Grade 9",
    topic: "Circles",
    course: "Class 9 Math (NCERT)",
    unit: "Circles",
    lesson: "Angles subtended by a chord at the centre",
    skill: "Comparing chord lengths by central angle",
    type: "mcq",
    prompt:
      "Chord AB subtends ∠AOB at the centre of a circle. Another chord CD in the same circle subtends ∠COD such that ∠AOB > ∠COD. What can we say about the lengths of the chords?",
    conceptSummary:
      "In the same circle (or congruent circles), the length of a chord increases as the angle it subtends at the centre increases: a larger central angle opens wider and spans a longer chord (up to 180°, the diameter).",
    options: [
      {
        id: "A",
        label: "AB < CD",
        misconceptionHint:
          "This reverses the relationship between central angle and chord length in a circle. Picture opening a compass wider from the centre: the distance between the tips gets longer, not shorter.",
      },
      {
        id: "B",
        label: "AB = CD",
        misconceptionHint:
          "Two chords in the same circle are equal in length only when they subtend equal angles at the centre. Here we are told ∠AOB is strictly greater than ∠COD.",
      },
      {
        id: "C",
        label: "AB > CD",
      },
    ],
    correctOptionId: "C",
    hints: [
      {
        id: "q2-h1",
        label: "Hint 1",
        content:
          "Hold two radii of the same length like a hinge at the centre O. As the angle between them gets wider, what happens to the straight-line distance between their endpoints?",
      },
      {
        id: "q2-h2",
        label: "Hint 2",
        content:
          "In the same circle, equal central angles correspond to equal chords, and a larger central angle corresponds to a longer chord.",
      },
    ],
    videoUrl:
      "https://www.khanacademy.org/math/ncert-class-9/x2757d6348a04b24e:circles-ncert-new/x2757d6348a04b24e:angle-subtended-by-a-chord-of-a-circle/v/proof-when-two-chords-subtend-equal-angles-at-the-centre-the-chords-are-equal",
    videoTitle:
      "Watch: Proof: When chords subtend equal angles at the centre",
  },
  {
    id: "q3-equal-chords-angles-mcq",
    subject: "Mathematics",
    grade: "Grade 9",
    topic: "Circles",
    course: "Class 9 Math (NCERT)",
    unit: "Circles",
    lesson: "Angles subtended by a chord at the centre",
    skill: "Equal chords subtend equal angles",
    type: "mcq",
    prompt:
      "Chords XY and MN of a circle have the exact same length (XY = MN). What is true about the angles they subtend at the centre O?",
    conceptSummary:
      "In the same circle (or congruent circles), equal chords subtend equal angles at the centre.",
    options: [
      {
        id: "A",
        label: "∠XOY > ∠MON",
        misconceptionHint:
          "A larger central angle would mean a longer chord. Since XY and MN are given as equal in length, compare whether their central angles can be different.",
      },
      {
        id: "B",
        label: "∠XOY = ∠MON",
      },
      {
        id: "C",
        label: "∠XOY + ∠MON = 180°",
        misconceptionHint:
          "Equal chords do not have to form a straight line together at the centre. Their central angles are equal to each other, not necessarily supplementary.",
      },
    ],
    correctOptionId: "B",
    hints: [
      {
        id: "q3-h1",
        label: "Hint 1",
        content:
          "Think about the two triangles △XOY and △MON. What do you know about their three side lengths (radii and chords)?",
      },
      {
        id: "q3-h2",
        label: "Hint 2",
        content:
          "Because all radii of the same circle are equal and XY = MN, the two triangles are congruent by SSS — so their angles at O must match.",
      },
    ],
    videoUrl:
      "https://www.khanacademy.org/math/ncert-class-9/x2757d6348a04b24e:circles-ncert-new/x2757d6348a04b24e:angle-subtended-by-a-chord-of-a-circle/v/proof-equal-chords-subtend-equal-angles",
    videoTitle: "Watch: Proof: Equal chords subtend equal angles",
  },
  {
    id: "q4-octagon-central-angle",
    subject: "Mathematics",
    grade: "Grade 9",
    topic: "Circles",
    course: "Class 9 Math (NCERT)",
    unit: "Circles",
    lesson: "Angles subtended by a chord at the centre",
    skill: "Central angles of regular polygons",
    type: "open_ended",
    prompt:
      "A regular octagon (8 equal sides) is inscribed in a circle with all corners on the circumference. How many degrees does one side subtend at the centre of the circle?",
    conceptSummary:
      "A full turn around the centre of a circle measures 360°. Because a regular octagon has 8 equal sides, drawing radii to each corner divides 360° into 8 equal central angles.",
    correctAnswer: "45",
    acceptedAnswers: ["45", "45°", "45 deg", "45 degree", "45 degrees"],
    unitSymbol: "°",
    unitLabel: "degrees",
    hints: [
      {
        id: "q4-h1",
        label: "Hint 1",
        content:
          "How many equal central angles meet at the centre when you connect every vertex of an 8-sided regular polygon to the centre?",
      },
      {
        id: "q4-h2",
        label: "Hint 2",
        content:
          "Divide the full 360° angle around the centre equally among all 8 sides.",
      },
    ],
    videoUrl:
      "https://www.khanacademy.org/math/ncert-class-9/x2757d6348a04b24e:circles-ncert-new/x2757d6348a04b24e:angle-subtended-by-a-chord-of-a-circle/v/proof-equal-chords-subtend-equal-angles",
    videoTitle: "Watch: Proof: Equal chords subtend equal angles",
    remediationVideoUrl:
      "https://www.khanacademy.org/math/geometry-home/geometry-shapes/angles-with-polygons/v/sum-of-the-exterior-angles-of-convex-polygon",
    remediationVideoTitle: "Watch: 360° & Polygon Angles",
  },
  {
    id: "q5-chord-equal-radius-angle",
    subject: "Mathematics",
    grade: "Grade 9",
    topic: "Circles",
    course: "Class 9 Math (NCERT)",
    unit: "Circles",
    lesson: "Angles subtended by a chord at the centre",
    skill: "Angles subtended by a chord at the centre",
    type: "open_ended",
    prompt:
      "In a circle with centre O, chord AB has the exact same length as the radius of the circle. How many degrees does chord AB subtend at the centre O?",
    conceptSummary:
      "Since OA and OB are both radii of the circle and AB equals the radius, all three sides of triangle AOB are equal (OA = OB = AB). That makes triangle AOB an equilateral triangle, so all three of its interior angles — including ∠AOB at the centre — are equal.",
    correctAnswer: "60",
    acceptedAnswers: ["60", "60°", "60 deg", "60 degree", "60 degrees"],
    unitSymbol: "°",
    unitLabel: "degrees",
    hints: [
      {
        id: "q5-h1",
        label: "Hint 1",
        content:
          "Look at triangle AOB formed by the chord AB and the two radii OA and OB. How do the lengths of its three sides compare?",
      },
      {
        id: "q5-h2",
        label: "Hint 2",
        content:
          "Since OA = OB = AB, triangle AOB is equilateral. The three interior angles of any triangle add up to 180° — divide that equally across the three equal angles.",
      },
    ],
    videoUrl:
      "https://www.khanacademy.org/math/ncert-class-9/x2757d6348a04b24e:circles-ncert-new/x2757d6348a04b24e:angle-subtended-by-a-chord-of-a-circle/v/proof-equal-chords-subtend-equal-angles",
    videoTitle: "Watch: Proof: Equal chords subtend equal angles",
    remediationVideoUrl:
      "https://www.khanacademy.org/math/geometry/hs-geo-congruence/hs-geo-congruence-theorems/v/equilateral-triangle-sides-and-angles-congruent",
    remediationVideoTitle: "Watch: Equilateral Triangle Sides & Angles",
  },
];
