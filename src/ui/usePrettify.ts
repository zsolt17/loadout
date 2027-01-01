import { useCallback, useEffect, useRef, useState } from 'react'
import { acceptPrettify, checkPrettify, getPrettifyJobs, rejectPrettify, startPrettify, storePretty } from '../data/repository'
import { describeLoadError } from '../engine/load-error'
import { isUnderWay, withJob } from '../engine/prettify'
import type { PrettifyJob } from '../engine/prettify'
import type { Garment } from '../engine/types'

const POLL_MS = 3000

export type Prettify = ReturnType<typeof usePrettify>

// The prettify jobs. Lives above the screens, so a job goes on while the user looks at
// something else. The jobs themselves are in the database and survive closing the app.
export function usePrettify(userId: string, onAccepted: (garment: Garment) => void) {
  const [jobs, setJobs] = useState<PrettifyJob[]>([])
  const [busy, setBusy] = useState<string | null>(null) // garment with a request under way
  const [problem, setProblem] = useState<{ garmentId: string; message: string } | null>(null)
  const working = useRef(false)

  // Failing quietly is fine: it is tried again on the next look at the app.
  const load = useCallback(async () => {
    const found = await getPrettifyJobs().catch(() => null)
    if (found) setJobs(found.reduceRight(withJob, [] as PrettifyJob[]))
  }, [])

  useEffect(() => {
    void load()
    const onShow = () => void (!document.hidden && load())
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [load])

  const underWay = jobs.filter(isUnderWay).map((j) => j.id).join()
  useEffect(() => {
    if (!underWay) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      if (!document.hidden && navigator.onLine) {
        try {
          const latest = await Promise.all(underWay.split(',').map(checkPrettify))
          if (stopped) return
          setJobs((all) => latest.reduce(withJob, all))
        } catch {
          // The job may be gone, for example with its garment. The list knows.
          if (!stopped) await load()
        }
      }
      if (!stopped) timer = setTimeout(poll, POLL_MS)
    }
    timer = setTimeout(poll, POLL_MS)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [underWay, load])

  // One request at a time, so a double tap sends one.
  async function run(garmentId: string, work: () => Promise<void>) {
    if (working.current) return
    working.current = true
    setBusy(garmentId)
    setProblem(null)
    try {
      await work()
    } catch (ex) {
      setProblem({ garmentId, message: describeLoadError(ex, navigator.onLine).message })
      // The answer may have got lost after the work was done.
      void load()
    } finally {
      working.current = false
      setBusy(null)
    }
  }

  const put = (job: PrettifyJob) => setJobs((all) => withJob(all, job))

  return {
    jobs,
    busy,
    problem,
    load,
    start: (garmentId: string) => run(garmentId, async () => put(await startPrettify(garmentId))),
    // Keeps what is shown now. Also clears a failed job.
    reject: (job: PrettifyJob) => run(job.garmentId, async () => put(await rejectPrettify(job.id))),
    accept: (job: PrettifyJob, { picture, stored }: { picture: Blob; stored: boolean }) =>
      run(job.garmentId, async () => {
        if (!stored) await storePretty(userId, job, picture)
        onAccepted(await acceptPrettify(job))
        put({ ...job, status: 'accepted' })
      }),
  }
}
