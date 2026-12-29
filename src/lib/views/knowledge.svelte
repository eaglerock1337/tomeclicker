<script lang="ts">
	import { tick } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import {
		KNOWLEDGE_NODES,
		lifetimeBonuses,
		nodeEffectRows,
		spendOn
	} from '#lib/utils/knowledge-display.ts';

	interface Props {
		game: Game;
	}

	// Bindable like the other pages: a purchase re-signals `game` so the root saves and
	// re-renders (0011 §4).
	let { game = $bindable() }: Props = $props();

	const kp = $derived({
		earned: game.knowledge.getEarned(),
		unspent: game.knowledge.getUnspent(),
		levels: Object.fromEntries(KNOWLEDGE_NODES.map((n) => [n.id, game.knowledge.getLevel(n.id)])),
		planned: game.knowledge.getPlanned()
	});
	const bonuses = $derived(lifetimeBonuses(kp.earned));

	// The respec being drawn up; null outside planning. Only "save" hands it to the game
	let draft = $state<Record<string, number> | null>(null);
	const levels = $derived(draft ?? kp.levels);
	const free = $derived(draft ? kp.earned - spendOn(draft) : kp.unspent);

	let planButton = $state<HTMLButtonElement>();
	let cancelButton = $state<HTMLButtonElement>();

	function save() {
		game = game;
		game.autoSave();
	}

	async function buy(id: string, event: MouseEvent) {
		const button = event.currentTarget as HTMLButtonElement;
		if (draft) draft = { ...draft, [id]: (draft[id] ?? 0) + 1 };
		else if (game.knowledge.buy(id)) save();
		else return;
		await tick();
		// A button that just disabled itself drops focus; keep it on the node
		if (button.disabled) button.closest<HTMLElement>('.node')?.focus();
	}

	async function startPlan() {
		draft = {};
		await tick();
		cancelButton?.focus();
	}

	/** Hands the game a plan, or null to drop the saved one */
	async function setPlan(nodes: Record<string, number> | null) {
		if (!game.knowledge.plan(nodes)) return;
		save();
		await closePlan();
	}

	/** Leaves planning; a plan saved earlier stays */
	async function closePlan() {
		draft = null;
		await tick();
		planButton?.focus();
	}
</script>

<ViewLayout title="KP upgrades">
	<div class="knowledge">
		<div class="points">
			<section class="box spend" aria-label="knowledge points" data-kp-summary tabindex="-1">
				<div class="big" class:some={free > 0}>{free} KP</div>
				<div class="small">{draft ? 'left in the new plan' : 'to spend'}</div>
			</section>
			<section class="box" aria-labelledby="lifetime-title">
				<h2 id="lifetime-title">lifetime KP: <b class="earned">{kp.earned}</b></h2>
				<ul>
					<li><span>character EXP</span><b class="value">{bonuses.charExp}</b></li>
					<li><span>stat EXP</span><b class="value">{bonuses.statExp}</b></li>
					<li><span>AP</span><b class="value">{bonuses.ap}</b></li>
				</ul>
				<p class="small">spending KP never lowers this.</p>
			</section>
		</div>

		<div class="nodes">
			{#each KNOWLEDGE_NODES as node (node.id)}
				{@const level = levels[node.id] ?? 0}
				{@const max = node.costs.length}
				{@const cost = node.costs[level]}
				{@const can = level < max && cost <= free}
				<section
					class="box node"
					class:maxed={level >= max}
					aria-label={node.name}
					data-cue-box={can ? 'green' : undefined}
					tabindex="-1"
				>
					<div class="top">
						<span>{node.name}</span>
						<span class="pips" role="img" aria-label="level {level} of {max}">
							{#each node.costs as _, i (i)}<span class:on={i < level}></span>{/each}
						</span>
					</div>
					<ul>
						{#each nodeEffectRows(node, level) as row (row.label)}
							<li>
								<span>{row.label}</span>
								<span class="value">
									{row.now}
									{#if row.next}
										<em>
											<span aria-hidden="true">→</span><span class="visually-hidden">
												next level
											</span>
											{row.next}
										</em>
									{/if}
								</span>
							</li>
						{/each}
					</ul>
					<button
						type="button"
						class:go={can}
						disabled={!can}
						aria-label={level < max ? `${cost} KP: ${node.name}` : `${node.name}, maxed`}
						onclick={(e) => buy(node.id, e)}
					>
						{level < max ? `${cost} KP` : 'maxed'}
					</button>
				</section>
			{/each}
		</div>

		<section class="box">
			<h2>respec</h2>
			{#if draft}
				<p class="small">
					spend your KP again above. it changes when you next retreat, and costs nothing.
				</p>
				<div class="choices">
					<button type="button" bind:this={cancelButton} onclick={closePlan}> cancel </button>
					<button type="button" onclick={() => setPlan(draft)}>save for the next run</button>
				</div>
			{:else}
				<p class="small" role="status">
					{kp.planned
						? 'a new plan is saved. it replaces your upgrades when you next retreat.'
						: 'move your KP around for free. it takes effect when you next retreat.'}
				</p>
				<div class:choices={kp.planned}>
					{#if kp.planned}
						<button type="button" onclick={() => setPlan(null)}>drop the plan</button>
					{/if}
					<button type="button" bind:this={planButton} onclick={startPlan}>
						{kp.planned ? 'change the plan' : 'plan the next run'}
					</button>
				</div>
			{/if}
		</section>
	</div>
</ViewLayout>

<style>
	.knowledge {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		color: var(--text);
		font-family: var(--font-data);
		font-weight: 400;
	}

	.box {
		padding: 0.75rem;
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
	}

	/* Side by side on phones too: what can be spent, then what all KP ever earned gives */
	.points {
		display: grid;
		grid-template-columns: minmax(6.5rem, 1fr) 2fr;
		gap: 0.75rem;
	}

	.points p {
		margin: 0.4rem 0 0;
	}

	.spend {
		display: flex;
		flex-direction: column;
		justify-content: center;
		text-align: center;
	}

	.big {
		font-size: 1.9rem;
		font-weight: 700;
		line-height: 1.1;
	}

	.some {
		color: var(--green);
	}

	.small {
		font-size: 0.75rem;
		line-height: 1.45;
	}

	.nodes {
		display: grid;
		gap: 0.75rem;
	}

	.node {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}

	/* Yellow edge for a finished one, as on the AP page; the label says maxed too */
	.node.maxed {
		border: 2px solid var(--yellow);
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
	}

	.pips {
		display: flex;
		gap: 0.25rem;
	}

	.pips span {
		width: 0.75rem;
		height: 0.75rem;
		box-sizing: border-box;
		border: 1px solid var(--text);
		border-radius: 3px;
	}

	.pips .on {
		background: var(--text);
	}

	ul {
		flex: 1;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.82rem;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 0.5rem;
		padding: 0.125rem 0;
	}

	.value {
		margin-left: auto;
		white-space: nowrap;
	}

	em {
		color: var(--green);
		font-style: normal;
		font-weight: 700;
	}

	h2 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
		font-weight: 400;
	}

	p {
		margin: 0 0 0.7rem;
	}

	button {
		width: 100%;
		min-height: 44px;
		padding: 0.6rem;
		font-family: var(--font-data);
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--text);
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	button.go {
		color: var(--alt-bg);
		background: var(--green);
		border-color: var(--green);
	}

	button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.choices {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (min-width: 640px) {
		.nodes {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
