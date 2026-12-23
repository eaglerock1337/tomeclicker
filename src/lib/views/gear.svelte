<script lang="ts">
	import { armorSetBonus } from '#lib/adventure/gear.ts';
	import type { Game } from '#lib/game.ts';
	import type { EquipmentSlot } from '#lib/config/gear.ts';
	import { ARMOR_SLOTS } from '#lib/config/zones.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import GearDetails from '#lib/components/GearDetails.svelte';
	import GearEquipButtons from '#lib/components/GearEquipButtons.svelte';
	import {
		bonusText,
		combatStats,
		formatCombatStat,
		gearRules,
		slotLabel
	} from '#lib/utils/gear-display.ts';
	import { formatPercent } from '#lib/utils/format.ts';

	let { game = $bindable() }: { game: Game } = $props();

	const slots: readonly EquipmentSlot[] = ['main-hand', 'off-hand', ...ARMOR_SLOTS];
	const owned = $derived(game.adventure.getOwnedGear());
	const equipped = $derived(new Map(owned.map((item) => [item.equippedSlot, item])));
	const bonuses = $derived(game.adventure.getGearBonuses());
	const combatant = $derived(game.adventure.getPlayerCombatant());
	const armor = $derived(ARMOR_SLOTS.map((slot) => equipped.get(slot)));
	const armorCount = $derived(armor.filter(Boolean).length);
	const setBonus = $derived(
		armorSetBonus(
			armor.map((item) => item?.level ?? 1),
			gearRules
		)
	);
</script>

<ViewLayout title="gear" width="dashboard" bottomFade>
	<div class="equipment">
		<section class="card" aria-labelledby="loadout-heading">
			<h2 id="loadout-heading">loadout</h2>
			<ul class="slots">
				{#each slots as slot (slot)}
					{@const item = equipped.get(slot)}
					<li>
						<div>
							<span class="slot">{slotLabel(slot)}</span>
							<strong>{item?.item.name ?? 'empty'}</strong>
						</div>
						{#if item}
							<button
								aria-label={`unequip ${slotLabel(slot)}`}
								onclick={() => {
									if (game.unequipGear(slot)) game = game;
								}}
							>
								unequip
							</button>
						{/if}
					</li>
				{/each}
			</ul>
			<p>
				armor set · {armorCount}/{ARMOR_SLOTS.length}
				{#if armorCount === ARMOR_SLOTS.length}
					· +{formatPercent(setBonus, 2)} to all combat stats
				{/if}
			</p>
		</section>

		<section class="card" aria-labelledby="stats-heading">
			<h2 id="stats-heading">combat totals</h2>
			{#if game.adventureNavState() === 'running'}
				<p class="run-note">loadout changes apply on your next run.</p>
			{/if}
			<dl>
				{#each combatStats as [stat, name] (stat)}
					<dt>{name}</dt>
					<dd>
						<strong>{formatCombatStat(combatant[stat])}</strong>
						{#if bonuses.flat[stat] || bonuses.percent[stat]}
							<span class="source">
								gear {bonuses.flat[stat] ? bonusText(bonuses.flat[stat]) : ''}
								{bonuses.percent[stat] ? bonusText(bonuses.percent[stat], true) : ''}
							</span>
						{/if}
					</dd>
				{/each}
			</dl>
		</section>

		<section class="inventory" aria-labelledby="inventory-heading">
			<h2 id="inventory-heading">inventory</h2>
			{#if owned.length === 0}
				<p>pick up your first gear in the bestiary.</p>
			{/if}
			{#each owned as item (item.key)}
				<article class="card">
					<h3>{item.item.name}</h3>
					<GearDetails owned={item} />
					{#if item.held > 0}
						<button
							class="refine"
							aria-label={`refine ${item.item.name} by ${item.held}`}
							onclick={() => {
								if (game.refineGear(item.key)) game = game;
							}}
						>
							refine ×{item.held}
						</button>
					{/if}
					<GearEquipButtons
						owned={item}
						onequip={(slot) => {
							if (game.equipGear(item.key, slot)) game = game;
						}}
					/>
				</article>
			{/each}
		</section>
	</div>
</ViewLayout>

<style>
	.equipment,
	.inventory {
		display: grid;
		gap: 1rem;
		min-width: 0;
	}
	.equipment {
		font-family: var(--font-data);
		font-size: 0.85rem;
	}
	.card {
		min-width: 0;
		padding: 0.75rem;
		border: 1px solid var(--text);
		border-radius: 8px;
		background: var(--alt-bg);
	}
	h2,
	h3 {
		margin: 0 0 0.5rem;
		font:
			700 1.15rem Lato,
			sans-serif;
	}
	h3 {
		font-size: 1rem;
	}
	.inventory h2,
	p,
	dl {
		margin: 0;
	}
	.slots {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
		gap: 0.5rem;
		margin: 0 0 0.75rem;
		padding: 0;
		list-style: none;
	}
	.slots li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.25rem;
		padding: 0.5rem;
		border: 1px solid var(--text);
		border-radius: 6px;
		overflow-wrap: anywhere;
	}
	.run-note {
		margin-bottom: 0.5rem;
		font-size: 0.75rem;
	}
	.slot,
	.source {
		display: block;
		font-size: 0.75rem;
		opacity: 0.8;
	}
	dl {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 0.25rem 0.75rem;
	}
	dd {
		text-align: right;
		margin: 0;
	}
	button {
		min-height: 2.75rem;
		padding: 0.25rem 0.5rem;
		font: inherit;
		color: var(--text);
		background: var(--bg);
		border: 1px solid var(--text);
		border-radius: 6px;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.refine {
		margin-bottom: 0.5rem;
		border-color: var(--green);
	}
	@media (min-width: 1024px) {
		.equipment {
			grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
			align-items: start;
		}
		.inventory {
			grid-column: 1 / -1;
			grid-template-columns: repeat(auto-fit, minmax(min(19rem, 100%), 1fr));
		}
		.inventory h2 {
			grid-column: 1 / -1;
		}
	}
</style>
