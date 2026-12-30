<script lang="ts">
	import { tick } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import OutOfContent from '#lib/components/OutOfContent.svelte';
	import {
		KNOWLEDGE_NODES,
		KNOWLEDGE_TIERS,
		lifetimeBonuses,
		neededBy,
		nodeEffectRows,
		spendOn,
		statusOf,
		type KnowledgeNode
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
	const free = $derived(draft ? Math.max(0, kp.earned - spendOn(draft)) : kp.unspent);

	let planButton = $state<HTMLButtonElement>();
	let cancelButton = $state<HTMLButtonElement>();

	function save() {
		game = game;
		game.autoSave();
	}

	// The box whose details show below: to begin with, the next step, main line first
	const unfinished = (n: KnowledgeNode) => kp.levels[n.id] < n.costs.length;
	let picked = $state(
		(
			KNOWLEDGE_NODES.find((n) => n.main && unfinished(n)) ??
			KNOWLEDGE_NODES.find(unfinished) ??
			KNOWLEDGE_NODES[0]
		).id
	);
	const node = $derived(KNOWLEDGE_NODES.find((n) => n.id === picked)!);
	const status = $derived(statusOf(levels, picked, free));
	const holder = $derived(neededBy(levels, picked));
	const nameOf = (id: string) => KNOWLEDGE_NODES.find((n) => n.id === id)!.name;
	let nodeButtons = $state<Record<string, HTMLButtonElement>>({});

	/** Why the next level can't be bought, or its price */
	function hint(id: string): string {
		const s = statusOf(levels, id, free);
		if (s.is === 'maxed') return 'maxed';
		if (s.is === 'locked') return `needs ${nameOf(s.needs)}`;
		if (s.is === 'short') return `${s.kp} KP short`;
		return `buy for ${KNOWLEDGE_NODES.find((n) => n.id === id)!.costs[levels[id] ?? 0]} KP`;
	}

	/** A button that just disabled itself drops focus; keep it on the node */
	async function keepFocus(event: MouseEvent) {
		const button = event.currentTarget as HTMLButtonElement;
		await tick();
		if (button.disabled) nodeButtons[picked]?.focus();
	}

	function buy(event: MouseEvent) {
		if (draft) draft = { ...draft, [picked]: (draft[picked] ?? 0) + 1 };
		else if (game.knowledge.buy(picked)) save();
		else return;
		return keepFocus(event);
	}

	function takeOut(event: MouseEvent) {
		if (!draft) return;
		draft = { ...draft, [picked]: draft[picked] - 1 };
		return keepFocus(event);
	}

	async function startPlan() {
		draft = { ...(kp.planned ?? kp.levels) };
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

{#snippet box(n: KnowledgeNode)}
	{@const level = levels[n.id] ?? 0}
	{@const max = n.costs.length}
	{@const is = statusOf(levels, n.id, free).is}
	<button
		type="button"
		class="node"
		class:main={n.main}
		class:owned={level > 0}
		class:maxed={is === 'maxed'}
		class:locked={is === 'locked'}
		class:picked={n.id === picked}
		aria-pressed={n.id === picked}
		aria-label="{n.name}, level {level} of {max}, {hint(n.id)}"
		data-node={n.id}
		data-cue-box={is === 'open' ? 'green' : undefined}
		bind:this={nodeButtons[n.id]}
		onclick={() => (picked = n.id)}
	>
		<span>{n.name}</span>
		<span class="state">
			{#if max > 1}
				<span class="pips">
					{#each n.costs as _, i (i)}<span class:on={i < level}></span>{/each}
				</span>
			{/if}
			{is === 'maxed' ? 'owned' : `${n.costs[level]} KP`}
		</span>
	</button>
{/snippet}

<ViewLayout title="KP upgrades" width="dashboard">
	<div class="knowledge">
		<div class="main-column">
			<section class="spend" aria-label="knowledge points">
				<span>
					<b class="big" class:some={free > 0}>{free} KP</b>
					{draft ? 'left in the new plan' : 'to spend'}
				</span>
				<span>earned: <b class="earned">{kp.earned}</b></span>
			</section>

			{#each KNOWLEDGE_TIERS as { tier, nodes, cost, line } (tier)}
				<section class="tier" aria-labelledby="tier-{tier}">
					<div class="tier-head">
						<h2 id="tier-{tier}">tier {tier}</h2>
						<span>
							{spendOn(Object.fromEntries(nodes.map((n) => [n.id, levels[n.id] ?? 0])))}/{cost} KP
						</span>
					</div>
					<p class="small">only the middle line leads on. the rest is optional.</p>
					{#each line as step, i (step.node.id)}
						{#if i > 0}
							<!-- The main line, with the branches of the node above on both sides of it -->
							<div class="between" class:lit={levels[step.node.id] > 0}>
								{#each line[i - 1].branches as branch, b (branch[0].id)}
									<div
										class="branch"
										style:grid-column={b < 2 ? b + 1 : b + 2}
										style:--reach={b === 0 || b === 3 ? 1 : 0}
										class:left={b < 2}
									>
										{#each branch as n (n.id)}
											<div class="link" class:lit={levels[n.id] > 0}>{@render box(n)}</div>
										{/each}
									</div>
								{/each}
							</div>
						{/if}
						{@render box(step.node)}
					{/each}
				</section>
			{/each}
			<!-- The main line opens the next tier (0012 §33), which isn't named before (operator, 2026-12-30) -->
			{#if KNOWLEDGE_NODES.every((n) => !n.main || kp.levels[n.id] > 0)}
				{@const next = `tier ${KNOWLEDGE_TIERS.length + 1}`}
				<OutOfContent {game} {next} formName="KP {next}" />
			{/if}
		</div>

		<div class="side-column">
			<section class="details" aria-label="details">
				<h2>{node.name}</h2>
				<ul>
					{#each nodeEffectRows(node, levels[picked] ?? 0) as row (row.label)}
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
				<div class:choices={draft}>
					{#if draft}
						<button
							type="button"
							class="take-out"
							disabled={!levels[picked] || !!holder}
							onclick={takeOut}
						>
							{holder ? `${holder.name} needs it` : 'take out'}
						</button>
					{/if}
					<button
						type="button"
						class="buy"
						class:go={status.is === 'open'}
						disabled={status.is !== 'open'}
						onclick={buy}
					>
						{hint(picked)}
					</button>
				</div>
			</section>

			<section class="box" aria-labelledby="lifetime-title">
				<h2 id="lifetime-title">from all KP ever earned</h2>
				<ul>
					<li><span>character EXP</span><b class="value">{bonuses.charExp}</b></li>
					<li><span>stat EXP</span><b class="value">{bonuses.statExp}</b></li>
					<li><span>AP</span><b class="value">{bonuses.ap}</b></li>
				</ul>
				<p class="small">spending KP never lowers this.</p>
			</section>

			<section class="box">
				<h2>respec</h2>
				{#if draft}
					<p class="small">
						tap an upgrade to take it out or add it. it changes when you next retreat, and costs
						nothing.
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
	</div>
</ViewLayout>

<style>
	.main-column {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.knowledge {
		max-width: var(--width-text);
		margin: 0 auto;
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

	.spend {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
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

	.tier {
		padding-top: 0.5rem;
		border-top: 2px solid var(--text);
	}

	.tier-head {
		display: flex;
		justify-content: space-between;
	}

	.tier-head h2 {
		margin: 0;
		font-weight: 700;
	}

	.node {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		align-items: center;
		gap: 0.3rem;
		position: relative;
		min-height: 4.4rem;
		padding: 0.35rem 0.15rem;
		font-size: 0.72rem;
		font-weight: 400;
		line-height: 1.2;
		background: var(--alt-bg);
	}

	.node.main {
		width: 56%;
		margin: 0 auto;
		font-size: 0.85rem;
	}

	/* Yellow for owned, as on the AP page; the pips and the word say it too */
	.node.owned {
		border-color: var(--yellow);
	}

	.node.maxed {
		background: color-mix(in srgb, var(--yellow) 10%, var(--alt-bg));
	}

	.node.locked {
		border-style: dashed;
	}

	.node.picked {
		box-shadow: 0 0 0 4px var(--blue);
	}

	.state {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
	}

	/* Two branches, the main line's gutter, two branches */
	.between {
		--gap: 0.4rem;
		--gutter: 1.4rem;
		--drop: 1.5rem;
		display: grid;
		grid-template-columns: 1fr 1fr var(--gutter) 1fr 1fr;
		gap: var(--gap);
		position: relative;
		min-height: 2rem;
		padding-bottom: 1.6rem;
	}

	.between::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: calc(50% - 3px);
		width: 6px;
		background: var(--text);
	}

	.between.lit::before {
		background: var(--yellow);
	}

	.link {
		position: relative;
		padding-top: var(--drop);
	}

	/* The drop into a branch's box */
	.link::before {
		content: '';
		position: absolute;
		top: 0;
		left: calc(50% - 1px);
		width: 2px;
		height: var(--drop);
		background: var(--text);
	}

	/* The first box of a branch starts lower, on the bar from the main line */
	.link:first-child::before {
		top: 0.75rem;
		height: calc(var(--drop) - 0.75rem);
	}

	.link:first-child::after {
		content: '';
		position: absolute;
		top: 0.75rem;
		left: 50%;
		/* To the main line: half this box, the gaps, and the box between if there is one */
		width: calc(50% + var(--gap) + var(--gutter) / 2 + var(--reach) * (100% + var(--gap)));
		height: 2px;
		background: var(--text);
	}

	.branch:not(.left) .link:first-child::after {
		left: auto;
		right: 50%;
	}

	.link.lit::before,
	.link.lit:first-child::after {
		z-index: 1;
		background: var(--yellow);
	}

	/* Stays in reach while the tree scrolls; the offset cancels the page's padding */
	/* On phones its boxes join the page: the details stick to the bottom of the screen while the
	   tree is on it, then settle above the other two */
	.side-column {
		display: contents;
	}

	.side-column .box {
		margin-top: 0.75rem;
	}

	.details {
		position: sticky;
		bottom: calc(-1 * var(--pad-y));
		z-index: 2;
		margin-top: 0.75rem;
		padding: 0.6rem 0.75rem;
		background: var(--alt-bg);
		border: 2px solid var(--blue);
		border-radius: 8px;
	}

	.details h2 {
		margin: 0 0 0.25rem;
		font-weight: 700;
	}

	.details ul {
		margin-bottom: 0.5rem;
	}

	/* On the right when there is room, like Upgrades (operator, 2026-12-29) */
	@media (min-width: 1024px) {
		.knowledge {
			display: flex;
			align-items: flex-start;
			gap: 2rem;
			max-width: none;
		}

		.main-column {
			flex: 1;
			min-width: 0;
		}

		.side-column {
			display: flex;
			flex: 0 0 18.33rem;
			flex-direction: column;
			gap: 0.75rem;
			position: sticky;
			top: 0;
		}

		.side-column .box {
			margin-top: 0;
		}

		.details {
			position: static;
			margin-top: 0;
			padding: 1rem;
		}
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
</style>
