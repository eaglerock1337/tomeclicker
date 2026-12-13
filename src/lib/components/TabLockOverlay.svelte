<!--
	Shown over the game when another tab holds the single-writer lock
	(utils/tab-lock.ts). Covers everything, including the nav, and has no
	button: the player closes the other tab.
-->
<div class="tab-lock" role="alertdialog" aria-modal="true" aria-labelledby="tab-lock-text">
	<p id="tab-lock-text">
		TomeClicker is open in another tab. this tab is paused and won't save. close the other tab to
		play here.
	</p>
</div>

<style>
	.tab-lock {
		position: fixed;
		inset: 0;
		/* Above the footer (100) and the story modal (9999) */
		z-index: 10000;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem;
		box-sizing: border-box;
		/* Dims the game behind it without hiding it */
		background-color: color-mix(in srgb, var(--bg) 70%, transparent);
		color: var(--text);
		font-family: Lato, sans-serif;
		text-align: center;
		touch-action: none;
	}

	p {
		max-width: 28rem;
		margin: 0;
		padding: 1.5rem 1.25rem;
		background-color: var(--alt-bg);
		border: 3px solid var(--text);
		border-radius: 12px;
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
		font-size: 1.1rem;
		line-height: 1.5;
	}
</style>
