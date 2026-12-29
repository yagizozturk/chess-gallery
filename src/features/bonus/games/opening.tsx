import { useState } from "react";

import type { OpeningStart } from "@/api/types";
import { OpeningLesson } from "@/features/bonus/games/opening-lesson";
import { OpeningRules } from "@/features/bonus/games/opening-rules";
import { OpeningTest } from "@/features/bonus/games/opening-test";
import type { BonusGameProps } from "@/features/bonus/games/types";

type Stage = "lesson" | "rules" | "test";

/** Learn an opening: the lesson, the test's rules, the test. Tried again, it is the test at once. */
export function OpeningGame({ start, again, onDone }: Omit<BonusGameProps<OpeningStart>, "info">) {
  const [stage, setStage] = useState<Stage>(again ? "test" : "lesson");
  switch (stage) {
    case "lesson":
      return <OpeningLesson start={start} onDone={() => setStage("rules")} />;
    case "rules":
      return <OpeningRules pass={start.pass_percent} onStart={() => setStage("test")} />;
    case "test":
      return <OpeningTest start={start} onDone={onDone} />;
  }
}
