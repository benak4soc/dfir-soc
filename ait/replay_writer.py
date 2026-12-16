
import json, sys, time
plan = json.load(open(sys.argv[1]))
speed = float(sys.argv[2])
handles = {k: open(v, "a") for k, v in plan["targets"].items()}
start = time.time()
for offset, target, line in plan["events"]:
    wait = start + offset / speed - time.time()
    if wait > 0:
        time.sleep(wait)
    handles[target].write(line if line.endswith("\n") else line + "\n")
    handles[target].flush()
print("replay finished", len(plan["events"]), "lines in", round(time.time() - start), "s", flush=True)
