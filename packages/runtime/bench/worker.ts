import type { Kernel } from "@tensorfoundry/kernels";
import { serve } from "../src/browser/host";
import { faulty } from "../test/faulty";
import { walk } from "../test/walk";

serve([walk, faulty] as unknown as Kernel[]);
