export function tryOnPhaseCopy(job: {
  phase?: string;
  status: string;
  queue_position?: number;
  message?: string;
}): { title: string; hint?: string } {
  if (job.message?.trim()) return { title: job.message.trim() };
  const phase = job.phase ?? job.status;
  if ((phase === "waiting" || phase === "queued") && job.queue_position) {
    return { title: "Navbatda", hint: `Orni: ${job.queue_position}` };
  }
  return { title: "Rasm tayyorlanmoqda" };
}
