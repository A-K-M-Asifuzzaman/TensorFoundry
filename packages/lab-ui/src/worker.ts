import { gradientDescent, type Kernel } from "@tensorfoundry/kernels";
import { serve } from "@tensorfoundry/runtime/host";

serve([gradientDescent as unknown as Kernel]);
