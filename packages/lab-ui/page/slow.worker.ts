/** PL-04 with a pause of 2 ms in each step, so that a test can press Pause in time. */
import { gradientDescent, type Kernel } from "@tensorfoundry/kernels";
import { serve } from "@tensorfoundry/runtime/host";

const slow: typeof gradientDescent = {
  ...gradientDescent,
  step(state, config, streams) {
    for (const end = performance.now() + 2; performance.now() < end; );
    return gradientDescent.step(state, config, streams);
  },
};
serve([slow as unknown as Kernel]);
