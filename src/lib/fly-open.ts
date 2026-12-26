import type { PrintedBook } from './volumes.ts';

const DURATION = 800;
/** Height of a printed cover for each unit of its width */
const COVER_RATIO = 1.422;

/**
 * A book leaves the shelf, turns to show its cover, then opens on the page. `go` changes the page
 * while the paper of the book covers the screen.
 */
export function flyOpen(spine: HTMLElement, book: PrintedBook, cover: string, go: () => void) {
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (still || document.querySelector('.fly')) return go();

	const from = spine.getBoundingClientRect();
	const width = Math.min(innerWidth * 0.6, 360);
	const height = width * COVER_RATIO;
	const left = (innerWidth - width) / 2;
	const top = (innerHeight - height) / 2;
	const scale = from.height / height;

	const scene = document.createElement('div');
	scene.className = `fly g${book.series}`;
	scene.setAttribute('aria-hidden', 'true');
	scene.innerHTML = `<div class="fbg"></div><div class="fbk" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px"><div class="fpg">${'<i></i>'.repeat(9)}</div><div class="fsp" style="width:${from.width / scale}px"></div><div class="fcv"><b>${book.spine}</b></div></div>`;
	const part = (name: string) => scene.querySelector<HTMLElement>(name)!;

	const copy = spine.cloneNode(true) as HTMLElement;
	copy.tabIndex = -1;
	copy.style.cssText += `;position:absolute;left:0;top:0;width:${from.width}px;height:${from.height}px;transform:scale(${1 / scale});transform-origin:0 0;transition:none`;
	part('.fsp').append(copy);

	// Until its image arrives, the book has a plain cover with its name.
	const image = new Image();
	image.alt = '';
	image.src = cover;
	if (image.complete && image.naturalWidth) part('.fcv').replaceChildren(image);
	else image.onload = () => part('.fcv').replaceChildren(image);

	document.body.append(scene);
	spine.style.visibility = 'hidden';

	const options: KeyframeAnimationOptions = { duration: DURATION, fill: 'both' };
	const place = (x: number, y: number, size: number, turn: number) =>
		`translate(${x}px, ${y}px) scale(${size}) rotateY(${turn}deg)`;
	const x = from.left - left - width;
	const y = from.top - top;
	part('.fbk').animate(
		[
			{ transform: place(x, y, scale, -90), easing: 'ease-out' },
			{ offset: 0.2, transform: place(x, y - 36, scale, -90), easing: 'cubic-bezier(.45,0,.2,1)' },
			{ offset: 0.48, transform: place(0, 0, 1, 0) },
			{ offset: 0.62, transform: place(0, 0, 1.02, 0), easing: 'ease-in-out' },
			{ transform: place(-width * 0.4, 0, 1.08, 0) }
		],
		options
	);
	part('.fbg').animate(
		[{ opacity: 0 }, { offset: 0.18, opacity: 0 }, { offset: 0.46, opacity: 1 }, { opacity: 1 }],
		options
	);
	part('.fcv').animate(
		[
			{ transform: 'rotateY(0)' },
			{ offset: 0.62, transform: 'rotateY(0)', easing: 'cubic-bezier(.4,0,.3,1)' },
			{ offset: 0.98, transform: 'rotateY(165deg)' },
			{ transform: 'rotateY(165deg)' }
		],
		options
	);
	const [spineView, middleView] = [`${from.left}px 50%`, `${innerWidth / 2}px 50%`];
	scene.animate(
		[
			{ perspectiveOrigin: spineView },
			{ offset: 0.2, perspectiveOrigin: spineView },
			{ offset: 0.48, perspectiveOrigin: middleView },
			{ perspectiveOrigin: middleView }
		],
		options
	);
	const end = scene.animate([{ opacity: 1 }, { offset: 0.86, opacity: 1 }, { opacity: 0 }], options);

	setTimeout(go, DURATION * 0.48);
	const finish = () => {
		scene.remove();
		spine.style.visibility = '';
	};
	end.onfinish = finish;
	setTimeout(finish, DURATION + 400); // Animations stop while the tab is hidden
}
