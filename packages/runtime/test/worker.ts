import { gradientDescent, type Kernel } from "@tensorfoundry/kernels";
import { serve } from "../src/browser/host";
import { faulty } from "./faulty";
import { walk } from "./walk";

serve([walk, faulty, gradientDescent] as unknown as Kernel[]);
