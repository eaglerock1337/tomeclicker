<script lang="ts">
	import { untrack } from 'svelte';
	import { Check, Lock } from '@lucide/svelte';
	import { armorSetBonus } from '#lib/adventure/gear.ts';
	import { withSet } from '#lib/adventure/jewelry.ts';
	import type { Game } from '#lib/game.ts';
	import { isItemReady, type OwnedItem } from '#lib/adventure/arsenal.ts';
	import { isCharm } from '#lib/config/jewelry.ts';
	import { ARMOR_SLOTS } from '#lib/config/zones.ts';
	import CharmList from '#lib/components/CharmList.svelte';
	import Disclosure from '#lib/components/Disclosure.svelte';
	import ItemDetails from '#lib/components/ItemDetails.svelte';
	import ItemTile from '#lib/components/ItemTile.svelte';
	import PaperDoll from '#lib/components/PaperDoll.svelte';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import {
		bonusText,
		combatStats,
		formatCombatStat,
		gearRules,
		jewelryRules,
		ITEM_BONUS_NAME,
		SLOT_BONUS_NAME,
		bonusTypeLabel,
		totalText
	} from '#lib/utils/gear-display.ts';
	import type { BonusType } from '#lib/adventure/slot-bonus.ts';
	import { formatPercent } from '#lib/utils/format.ts';

	let { game = $bindable() }: { game: Game } = $props();

	const zones = $derived(game.adventure.getArsenal());
	const gear = $derived(game.adventure.getOwnedGear());
	// Set pieces read as they pay, with what the rest of the set adds (0024 §6)
	const jewelry = $derived.by(() => {
		const found = game.adventure.getOwnedJewelry();
		const items = found.map(({ item }) => item);
		return found.map((piece) => ({ ...piece, item: withSet(piece.item, items) }));
	});
	const owned = $derived<OwnedItem[]>([...gear, ...jewelry]);
	const charms = $derived(jewelry.filter(({ item }) => isCharm(item)));
	const bonuses = $derived(game.adventure.getGearBonuses());
	const combatant = $derived(game.adventure.getPlayerCombatant());
	const wornArmor = $derived(
		ARMOR_SLOTS.flatMap((slot) => gear.find((item) => item.equippedSlot === slot) ?? [])
	);
	const setBonus = $derived(armorSetBonus(wornArmor, gearRules));
	// A set is one zone's five pieces, so count the zone worn most
	const setWorn = $derived(
		Math.max(...zones.map(({ id }) => wornArmor.filter(({ item }) => item.zone === id).length), 0)
	);

	// Item details sit beside the doll on desktop. On phones, and once that panel has scrolled
	// away, a tapped item opens them floating above the nav instead.
	const WIDE = '(min-width: 1024px)';
	let wide = $state(typeof matchMedia !== 'function' || matchMedia(WIDE).matches);
	$effect(() => {
		if (typeof matchMedia !== 'function') return;
		const query = matchMedia(WIDE);
		const update = () => (wide = query.matches);
		update();
		query.addEventListener?.('change', update);
		return () => query.removeEventListener?.('change', update);
	});

	let panelPlace = $state<HTMLElement>();
	let panelInView = $state(true);
	let opened = $state(false);
	$effect(() => {
		if (!panelPlace || typeof IntersectionObserver !== 'function') return;
		const observer = new IntersectionObserver(
			([entry]) => {
				panelInView = entry.intersectionRatio >= 0.5;
				// Back in view: the panel is in its place again, so nothing is left floating
				if (panelInView && wide) opened = false;
			},
			{ threshold: 0.5 }
		);
		observer.observe(panelPlace);
		return () => observer.disconnect();
	});
	const docked = $derived(opened && (!wide || !panelInView));

	// Something worn, else something wearable, else anything. Picked once: the loadout and the drops that decide it
	// change while the page is open, and the panel must not move to another item by itself
	const defaultItem = () =>
		owned.find((item) => item.equippedSlot) ?? owned.find((item) => !item.locked) ?? owned[0];
	let chosenKey = $state<string | undefined>(untrack(() => defaultItem()?.key));
	const selected = $derived<OwnedItem | undefined>(
		owned.find((item) => item.key === chosenKey) ?? defaultItem()
	);
	const shown = $derived(selected && (wide || opened) ? selected : undefined);
	// Only types with an item to spare, so later ones stay a surprise (0024 §3)
	const BONUS_TYPES: BonusType[] = [
		'main-hand-heavy',
		'main-hand-normal',
		'main-hand-light',
		'either-hand',
		'off-hand-weapon',
		'shield',
		...ARMOR_SLOTS,
		'amulet',
		'ring'
	];
	const slotBonuses = $derived(
		BONUS_TYPES.map((type) => ({
			type,
			...game.adventure.getSlotBonus(type),
			next: game.adventure.getSlotBonus(type, 1).bonus
		})).filter((row) => row.total > 0)
	);
	let slotBonusOpen = $state(false);

	let opener: Element | null = null;
	function select(key: string) {
		opener = document.activeElement;
		// A second tap on the item closes the floating panel
		opened = (!wide || !panelInView) && !(docked && key === selected?.key);
		chosenKey = key;
		apply(game.markItemSeen(key));
	}
	function close() {
		opened = false;
		if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
	}
	function apply(changed: boolean) {
		if (changed) game = game;
	}
	const RINGS = ['ring', 'ring-2'] as const;
	const zoneName = (id: string) => zones.find((zone) => zone.id === id)?.name ?? '';
</script>

<ViewLayout title="arsenal" width="dashboard" bottomFade>
	<div class="arsenal" class:sheet-open={docked}>
		<div class="top" class:slot-bonus-open={slotBonusOpen}>
			<section class="card" aria-labelledby="loadout-heading">
				<div class="card-head">
					<h2 id="loadout-heading">loadout</h2>
					<span class="muted">changes apply on your next run.</span>
				</div>
				<PaperDoll
					{owned}
					selectedKey={shown?.key ?? null}
					onselect={select}
					rings={RINGS.filter((slot) => game.adventure.isSlotOpen(slot))}
					newSlots={game.adventure.getNewSlots()}
					onslotseen={(slot) => apply(game.markSlotSeen(slot))}
				/>
			</section>

			<div class="side">
				<div class="panel-place" bind:this={panelPlace}>
					{#if shown}
						<ItemDetails
							owned={shown}
							slotBonus={game.adventure.getItemSlotBonus(shown.key)}
							zoneName={zoneName(shown.item.zone)}
							{docked}
							onclose={close}
							onrefine={() => apply(game.refineGear(shown.key))}
							onequip={(slot) => apply(game.equipGear(shown.key, slot))}
							onunequip={(slot) => apply(game.unequipGear(slot))}
						/>
					{/if}
				</div>
				<section class="card" aria-labelledby="totals-heading">
					<h2 id="totals-heading">combat totals</h2>
					<dl>
						{#each combatStats as [stat, name] (stat)}
							<div>
								<dt>{name}</dt>
								<dd>
									<strong>{formatCombatStat(combatant[stat])}</strong>
									{#if bonuses.flat[stat] || bonuses.percent[stat]}
										<span class="muted">
											gear {bonuses.flat[stat] ? bonusText(bonuses.flat[stat]) : ''}
											{bonuses.percent[stat] ? bonusText(bonuses.percent[stat], true) : ''}
										</span>
									{/if}
								</dd>
							</div>
						{/each}
						<div>
							<dt>armor set {setWorn}/{ARMOR_SLOTS.length}</dt>
							<dd>
								{#if setBonus}
									<strong>{bonusText(setBonus, true)}</strong>
									<span class="muted">to every stat</span>
								{:else}
									<span class="muted">wear all {ARMOR_SLOTS.length}</span>
								{/if}
							</dd>
						</div>
					</dl>
				</section>
				{#if slotBonuses.length}
					<section class="card slot-bonus" aria-label={SLOT_BONUS_NAME}>
						<Disclosure
							title={SLOT_BONUS_NAME}
							id="slot-bonus-body"
							level={2}
							bind:open={slotBonusOpen}
						>
							<p>
								items you aren't wearing raise the main stats of the one you wear of the same type.
							</p>
							<table>
								<thead>
									<tr>
										<th scope="col">type</th>
										<th scope="col">levels</th>
										<th scope="col">bonus</th>
										<th scope="col">next level</th>
									</tr>
								</thead>
								<tbody>
									{#each slotBonuses as row (row.type)}
										<tr>
											<th scope="row">{bonusTypeLabel(row.type)}</th>
											<td>{totalText(row.total)}</td>
											<td>+{formatPercent(row.bonus, 3)}</td>
											<td>+{formatPercent(row.next, 3)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</Disclosure>
					</section>
				{/if}
			</div>
		</div>

		{#if charms.length}
			<CharmList {charms} selectedKey={shown?.key ?? null} onselect={select} />
		{/if}

		<section class="card" aria-labelledby="items-heading">
			<div class="grid-head">
				<h2 id="items-heading">every item</h2>
				<div class="legend">
					<span>
						<i class="mark"><Check size="0.7rem" strokeWidth={2.5} aria-hidden="true" /></i>
						equipped
					</span>
					{#if charms.length}
						<span><i class="charm-swatch"></i>charms, always active</span>
					{/if}
					{#if owned.some((item) => item.unseen)}
						<span><i class="held new">new</i>not looked at yet</span>
					{/if}
					<span><i class="held">+n</i>ready to level up</span>
					{#if owned.some((item) => item.locked)}
						<span><Lock size="0.75rem" aria-hidden="true" />locked until it drops again</span>
					{/if}
					<!-- Kept quiet until one is reached, so the cap isn't spoiled (0024 §3) -->
					{#if gear.some((item) => item.level === gearRules.maxLevel) || jewelry.some((item) => item.level === jewelryRules.maxLevel)}
						<span><i class="maxed"></i>max level</span>
					{/if}
					<span><i class="bar"><i></i></i>{ITEM_BONUS_NAME} EXP</span>
				</div>
			</div>
			<div class="groups column-heads" aria-hidden="true">
				<div>armor</div>
				<div>hands</div>
				<div>jewelry</div>
			</div>
			{#each zones as zone (zone.id)}
				{@const groups = [zone.armor, zone.hands, zone.jewelry]}
				{@const items = groups.flat()}
				{@const found = items.filter(Boolean).length}
				<section
					class="zone"
					class:blank={found === 0}
					data-cue-box={items.some((item) => item && isItemReady(item)) ? 'green' : undefined}
					aria-label="zone {zone.number}"
				>
					<div class="zone-head">
						<h3>zone {zone.number} · {zone.name}</h3>
						<span>{found} / {items.length} found</span>
					</div>
					<div class="groups">
						{#each groups as group, g (g)}
							<div class="group">
								<!-- Charms close the row (jewelry.yaml). Kept quiet until the first one -->
								{#if group === zone.jewelry && charms.length}
									<i class="charm-panel"></i>
								{/if}
								{#each group as item, i (i)}
									<ItemTile
										owned={item}
										selected={item !== null && item.key === shown?.key}
										onselect={select}
									/>
								{/each}
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</section>
	</div>
</ViewLayout>

<style>
	.arsenal {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		font-family: var(--font-data);
	}
	.top {
		display: grid;
		grid-template-columns: minmax(0, 23rem) minmax(0, 1fr);
		gap: 1rem;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	/* The details scroll inside whatever height is left, so keep them a usable one now that
	   the slot bonus card shares the column */
	.panel-place {
		flex: 1;
		min-height: 27rem;
	}
	.card {
		min-width: 0;
		padding: 0.75rem;
		background: var(--alt-bg);
		border: 1px solid color-mix(in srgb, var(--text) 55%, transparent);
		border-radius: 10px;
	}
	.card-head,
	.zone-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
	}
	.card-head {
		margin-bottom: 0.6rem;
	}
	h2,
	h3,
	dl,
	dd {
		margin: 0;
	}
	h2 {
		font:
			700 1.05rem Lato,
			sans-serif;
	}
	h3 {
		font:
			700 0.85rem Lato,
			sans-serif;
	}
	.muted {
		font-size: 0.7rem;
		opacity: 0.8;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
		gap: 0.4rem 1rem;
		margin-top: 0.55rem;
		font-size: 0.75rem;
	}
	dd .muted {
		display: block;
		font-size: 0.65rem;
	}
	/* The head is the card's whole height when closed: the button supplies the padding */
	.card.slot-bonus {
		padding-block: 0.25rem;
	}
	.slot-bonus :global(.disclosure-head) {
		font:
			700 1.05rem Lato,
			sans-serif;
	}
	/* Ten short rows: no scrolling inside the card */
	.slot-bonus :global(.disclosure-body) {
		max-height: none;
	}
	.slot-bonus p {
		margin: 0 0 0.5rem;
		font-size: 0.7rem;
		opacity: 0.8;
	}
	table {
		width: 100%;
		margin-bottom: 0.4rem;
		border-collapse: collapse;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	th,
	td {
		padding: 0.2rem 0 0.2rem 0.5rem;
		text-align: right;
	}
	th:first-child {
		padding-left: 0;
		text-align: left;
	}
	thead th {
		font-weight: 400;
		opacity: 0.8;
	}
	tbody tr {
		border-top: 1px solid color-mix(in srgb, var(--text) 25%, transparent);
	}
	tbody th {
		font-weight: 400;
	}
	.grid-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.4rem 1rem;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.9rem;
		font:
			400 0.72rem Lato,
			sans-serif;
	}
	.legend span {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}
	.legend i {
		font-style: normal;
	}
	.mark {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 4px;
		color: var(--bg);
		background: var(--text);
	}
	.held {
		padding: 3px 5px;
		border-radius: 9px;
		font: 700 0.62rem/1 var(--font-data);
		color: var(--bg);
		background: var(--green);
	}
	.maxed {
		width: 0.85rem;
		height: 0.85rem;
		border: 2px solid var(--yellow);
		border-radius: 3px;
	}
	.bar {
		position: relative;
		width: 1.8rem;
		height: 5px;
		border-radius: 3px;
		background: color-mix(in srgb, var(--text) 18%, transparent);
	}
	.bar i {
		position: absolute;
		inset: 0 55% 0 0;
		border-radius: 3px;
		background: var(--text);
	}
	.zone {
		margin-top: 0.7rem;
		padding-top: 0.55rem;
		border-top: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
	}
	/* The cue box sits just outside the zone, clear of its tiles */
	.zone[data-cue-box] {
		--cue-box-offset: 3px;
		border-radius: 6px;
	}
	.zone-head {
		margin-bottom: 0.5rem;
	}
	.zone-head span {
		font-size: 0.7rem;
		opacity: 0.8;
	}
	.groups {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
	}
	/* Behind the charms' two places. Absolute, so it takes no cell of its own */
	.charm-panel {
		position: absolute;
		grid-column: 4 / -1;
		inset: -4px -4px -4px -2px;
	}
	.charm-panel,
	.charm-swatch {
		background: color-mix(in srgb, var(--text) 30%, var(--alt-bg));
		border-radius: 10px;
	}
	.charm-swatch {
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 4px;
	}
	.group {
		position: relative;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.3rem;
	}
	.column-heads {
		margin-top: 0.6rem;
		font-size: 0.65rem;
		text-align: center;
	}
	.column-heads div {
		padding-bottom: 2px;
		border-bottom: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
		opacity: 0.8;
	}
	.column-heads + .zone {
		margin-top: 0.3rem;
		border-top: 0;
	}
	/* Opened, the card makes its column longer: the doll's card doesn't stretch to match */
	@media (min-width: 1024px) {
		.slot-bonus-open > .card {
			align-self: start;
		}
	}
	@media (max-width: 1023px) {
		/* Room to scroll the last rows clear of the open sheet (its height: ItemDetails) */
		.sheet-open {
			padding-bottom: min(70dvh, 31rem);
		}
		.top {
			display: flex;
			flex-direction: column;
		}
		/* The details float here, so their place in the column takes no room */
		.panel-place {
			display: contents;
		}
	}
	/* Fifteen no longer fit with their slot labels: each group gets its own row */
	@media (max-width: 1199px) {
		.groups {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.55rem;
		}
		.column-heads {
			display: none;
		}
		.column-heads + .zone {
			margin-top: 0.7rem;
			border-top: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
		}
	}
	/* All four columns on the narrowest phones */
	@media (max-width: 349px) {
		table {
			font-size: 0.65rem;
		}
		th,
		td {
			padding-left: 0.3rem;
		}
	}
	@media (max-width: 700px) {
		.card {
			padding: 0.6rem 0.5rem;
		}
		dl {
			grid-template-columns: 1fr 1fr;
		}
		.legend {
			gap: 0.35rem 0.7rem;
			font-size: 0.66rem;
		}
		.zone.blank :global(.tile) {
			height: 2.1rem;
			font-size: 1rem;
		}
	}
</style>
