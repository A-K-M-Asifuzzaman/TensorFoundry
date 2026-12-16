import { gradientDescent } from "@tensorfoundry/kernels";
import { serve } from "../src/browser/host";
import { faulty } from "./faulty";
import { walk } from "./walk";

serve([walk, faulty, gradientDescent]);
