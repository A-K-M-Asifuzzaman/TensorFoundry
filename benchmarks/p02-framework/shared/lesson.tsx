/** The static part of both lessons. Each framework renders it to HTML when it builds the site. */
import { LossFormula, UpdateFormula } from "@tensorfoundry/lab-ui";
import type { ReactNode } from "react";

// The Bangla text is a draft for this comparison. Nobody has reviewed it, and it is never published.
export const LESSONS = [
  {
    path: "/lesson-1/",
    surface: "quadratic",
    title: ["How large is a step?", "একটি ধাপ কত বড়?"],
    text: [
      "Gradient descent moves against the slope. The learning rate sets how far. On this surface the curvature in y is 25 times the curvature in x, so one learning rate must serve both.",
      "গ্রেডিয়েন্ট ডিসেন্ট ঢালের বিপরীত দিকে চলে। লার্নিং রেট ঠিক করে কতদূর। এই পৃষ্ঠে y দিকের বক্রতা x দিকের ২৫ গুণ, তাই একটি লার্নিং রেটকে দুই দিকেই কাজ করতে হয়।",
    ],
  },
  {
    path: "/lesson-2/",
    surface: "saddle",
    title: ["A flat place is not always a minimum", "সমতল স্থান সব সময় সর্বনিম্ন নয়"],
    text: [
      "The gradient is also zero at a saddle point. Start exactly on the line y = 0 and the path ends there. Start a little beside it and the path leaves.",
      "স্যাডল বিন্দুতেও গ্রেডিয়েন্ট শূন্য। ঠিক y = 0 রেখায় শুরু করলে পথ সেখানেই শেষ হয়। একটু পাশে শুরু করলে পথ সরে যায়।",
    ],
  },
] as const;

const Both = ({ text: [en, bn] }: { text: readonly [string, string] }) => (
  <>
    <span className="en">{en}</span>
    <span className="bn" lang="bn">
      {bn}
    </span>
  </>
);

const plainLink = (path: string, content: ReactNode, current: boolean) => (
  <a href={path} aria-current={current ? "page" : undefined}>
    {content}
  </a>
);

/** The links and the two interactive parts come from the framework. */
export function Lesson(props: {
  index: 0 | 1;
  link?: typeof plainLink;
  toggle?: ReactNode;
  lab?: ReactNode;
}) {
  const link = props.link ?? plainLink;
  const lesson = LESSONS[props.index];
  return (
    <>
      <header>
        <nav aria-label="Lessons">
          <ul>
            {LESSONS.map((l, i) => (
              <li key={l.path}>{link(l.path, <Both text={l.title} />, i === props.index)}</li>
            ))}
          </ul>
        </nav>
        {props.toggle}
      </header>
      <main>
        <h1>
          <Both text={lesson.title} />
        </h1>
        <p>
          <Both text={lesson.text} />
        </p>
        <UpdateFormula />
        <LossFormula surface={lesson.surface} />
        {props.lab}
      </main>
    </>
  );
}
