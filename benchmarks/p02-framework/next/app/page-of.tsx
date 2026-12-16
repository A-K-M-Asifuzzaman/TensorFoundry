import { Lesson } from "@benchmark/shared";
import Link from "next/link";
import { LabIsland, LanguageToggle } from "./client";

export const pageOf = (index: 0 | 1) => (
  <Lesson
    index={index}
    link={(path, content, current) => (
      <Link href={path} aria-current={current ? "page" : undefined}>
        {content}
      </Link>
    )}
    toggle={<LanguageToggle />}
    lab={<LabIsland index={index} />}
  />
);
