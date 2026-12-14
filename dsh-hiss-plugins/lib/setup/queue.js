/**
 * Run asynchronous work one item at a time.
 *
 * The settings and rules routes are read-modify-write over one document. Two
 * quick saves would otherwise read the same snapshot and the later write would
 * silently drop the earlier change, so every request through the route runs
 * after the one before it settled.
 *
 * @module dsh-hiss-plugins/setup/queue
 */

/**
 * Create one serializer.
 * @returns {(work: () => unknown) => Promise<unknown>} the serializer.
 */
export function createQueue() {
	let tail = Promise.resolve();
	return (work) => {
		const next = tail.then(work);
		// A failed item must not poison the queue for the next request.
		tail = next.then(() => {}, () => {});
		return next;
	};
}
