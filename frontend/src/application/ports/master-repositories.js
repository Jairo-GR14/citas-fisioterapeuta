/**
 * Internal structural ports. UI uses only di/container.services.
 * PatientRepository: list(), get(id), create(data,assertCurrent),
 * update(id,data,assertCurrent), deactivate(id,assertCurrent).
 * PhysiotherapistRepository: list(), get(id), create(data,assertCurrent),
 * update(id,data,assertCurrent), setActive(id,active,expected,assertCurrent), getSchedule(id).
 * ServiceRepository: list(), get(id), create(data,assertCurrent), update(id,data,assertCurrent).
 * MasterContextRepository: assertSession(id), getAccount(id), getRelations().
 * All data methods async; context/commit guard synchronous. Each read returns a copy.
 * Commit guards run after latency and immediately before an atomic synchronous commit.
 * No credential fields accepted by repository ports.
 */
export {};
