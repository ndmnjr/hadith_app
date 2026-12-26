<!-- The mark and the lettered name, drawn as masks so that they take the colours of the look. -->
<span class="mark"></span><span class="name"></span>

<style>
	span {
		flex: none;
		forced-color-adjust: none;
		mask: var(--image) center / contain no-repeat;
	}

	.mark {
		--image: url('../logo/mark.svg');
		height: 34px;
		aspect-ratio: 72 / 92.67;
		background: var(--highlight);
	}

	.name {
		--image: url('../logo/name.svg');
		height: 44px;
		aspect-ratio: 1000 / 345;
		background: var(--on-cover);
	}

	@media (max-width: 760px) {
		.mark {
			height: 31px;
		}

		.name {
			height: 40px;
		}
	}
</style>
