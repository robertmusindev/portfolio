// L'unico indirizzo del sito che non è un file: /api/contatto riceve il modulo dei contatti. Cloudflare Pages lo mette online insieme a dist/.
import { receive } from '../../contatti/ricevi.js';

export const onRequestPost = receive;
export const onRequestGet = ({ request }) => Response.redirect(new URL('/#contatti', request.url), 303);
