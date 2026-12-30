import { Component } from '@angular/core';
import { Firestore, collection, collectionData, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { Perfume } from './perfumes.component';

export interface CatalogoPerfume {
  codigo: string;
  nombre: string;
  marca: string;
  anio: number;
  familia: string;
  genero: 'Masculino' | 'Femenino';
  nuevo?: boolean;
}

const CATALOGO: CatalogoPerfume[] = [
  // ── MASCULINOS ──────────────────────────────────────────
  { codigo: 'H-01', nombre: 'DRAKKAR NOIR',              marca: 'Guy Laroche',      anio: 1982, familia: 'Fougere Fresco',        genero: 'Masculino' },
  { codigo: 'H-02', nombre: 'AZZARO',                    marca: 'Azzaro',           anio: 1978, familia: 'Fougere Aromático',     genero: 'Masculino' },
  { codigo: 'H-03', nombre: 'QUORUM',                    marca: 'Puig',             anio: 1982, familia: 'Chypre Aromático',      genero: 'Masculino' },
  { codigo: 'H-04', nombre: 'PACO RABANNE',              marca: 'Paco Rabanne',     anio: 1973, familia: 'Fougere Aromático',     genero: 'Masculino' },
  { codigo: 'H-05', nombre: 'INVICTUS PLATINUM',         marca: 'Paco Rabanne',     anio: 2022, familia: 'Maderoso Aromático',    genero: 'Masculino' },
  { codigo: 'H-06', nombre: 'POLO BLUE MEN',             marca: 'Ralph Lauren',     anio: 2002, familia: 'Maderoso Frutal',       genero: 'Masculino' },
  { codigo: 'H-07', nombre: '212 HEROES MEN',            marca: 'Carolina Herrera', anio: 2021, familia: 'Fougere Frutal',        genero: 'Masculino' },
  { codigo: 'H-08', nombre: 'ARMANI CODE SPORT',         marca: 'Giorgio Armani',   anio: 2004, familia: 'Maderoso Aromático',    genero: 'Masculino' },
  { codigo: 'H-09', nombre: 'TOMMY',                     marca: 'Tommy Hilfiger',   anio: 1995, familia: 'Maderoso Aromático',    genero: 'Masculino' },
  { codigo: 'H-10', nombre: 'CAROLINA HERRERA',          marca: 'Carolina Herrera', anio: 1991, familia: 'Maderoso Aromático',    genero: 'Masculino' },
  { codigo: 'H-11', nombre: 'AGUA BRAVA',                marca: 'Puig',             anio: 1968, familia: 'Fougere Aromático',     genero: 'Masculino' },
  { codigo: 'H-12', nombre: 'TED LAPIDUS POUR HOMME',   marca: 'Ted Lapidus',      anio: 1978, familia: 'Chypre Maderoso',       genero: 'Masculino' },
  { codigo: 'H-13', nombre: 'POLO SPORT',                marca: 'Ralph Lauren',     anio: 1994, familia: 'Fougere Aromático',     genero: 'Masculino' },
  { codigo: 'H-14', nombre: '212 FOR MEN',               marca: 'Carolina Herrera', anio: 1999, familia: 'Maderoso Verde',        genero: 'Masculino' },
  { codigo: 'H-15', nombre: 'SAUVAGE ELIXIR',            marca: 'Christian Dior',   anio: 2021, familia: 'Fougere Aromático',     genero: 'Masculino' },
  { codigo: 'H-16', nombre: 'STRONGER WITH YOU',         marca: 'Armani',           anio: 2017, familia: 'Oriental Frutal',       genero: 'Masculino', nuevo: true },
  { codigo: 'H-17', nombre: 'BURBERRY HERO',             marca: 'Burberry',         anio: 2021, familia: 'Oriental Frutal',       genero: 'Masculino' },
  { codigo: 'H-18', nombre: 'SAUVAGE',                   marca: 'Christian Dior',   anio: 2015, familia: 'Fougere Maderoso',      genero: 'Masculino' },
  { codigo: 'H-19', nombre: 'FAHRENHEIT',                marca: 'Christian Dior',   anio: 1988, familia: 'Maderoso Floral',       genero: 'Masculino' },
  { codigo: 'H-20', nombre: 'ACQUA DI GIO PROFONDO',    marca: 'Giorgio Armani',   anio: 2020, familia: 'Cítrico Amaderado',     genero: 'Masculino' },
  { codigo: 'H-21', nombre: 'ELEMENTS',                  marca: 'Hugo Boss',        anio: 1993, familia: 'Maderoso Aromático',    genero: 'Masculino' },
  { codigo: 'H-22', nombre: 'ACQUA DI GIO',              marca: 'Giorgio Armani',   anio: 1996, familia: 'Maderoso Cítrico',      genero: 'Masculino' },
  { codigo: 'H-23', nombre: 'HALLOWEEN MAN',             marca: 'Jesus Del Pozo',   anio: 1997, familia: 'Oriental Maderoso',     genero: 'Masculino' },
  { codigo: 'H-24', nombre: 'BOSS',                      marca: 'Hugo Boss',        anio: 1998, familia: 'Oriental Maderoso',     genero: 'Masculino' },
  { codigo: 'H-25', nombre: '212 VIP MEN',               marca: 'Carolina Herrera', anio: 2011, familia: 'Oriental Maderoso',     genero: 'Masculino' },
  { codigo: 'H-26', nombre: 'CK ONE',                    marca: 'Calvin Klein',     anio: 1994, familia: 'Cítrico Fresco',        genero: 'Masculino' },
  { codigo: 'H-27', nombre: 'XS BLACK MEN',              marca: 'Paco Rabanne',     anio: 2005, familia: 'Maderoso Frutal',       genero: 'Masculino' },
  { codigo: 'H-28', nombre: 'EROS',                      marca: 'Versace',          anio: 2012, familia: 'Oriental Maderoso',     genero: 'Masculino' },
  { codigo: 'H-29', nombre: 'ONE MILLION INTENSE',       marca: 'Paco Rabanne',     anio: 2013, familia: 'Oriental Frutal',       genero: 'Masculino' },
  { codigo: 'H-30', nombre: 'LIGHT BLUE MEN',            marca: 'Dolce & Gabbana',  anio: 2007, familia: 'Maderoso Aromático',    genero: 'Masculino' },
  { codigo: 'H-31', nombre: 'POLO BLACK',                marca: 'Ralph Lauren',     anio: 2007, familia: 'Fougere Maderoso',      genero: 'Masculino' },
  { codigo: 'H-32', nombre: 'Y EDT (Y.S.L.)',            marca: 'Yves Saint Laurent',anio: 2021, familia: 'Fougere Maderoso',     genero: 'Masculino' },
  { codigo: 'H-33', nombre: 'LE BEU (J.P. GAULTIER)',   marca: 'Jean Paul Gaultier',anio: 2019, familia: 'Fougere Oriental',     genero: 'Masculino' },
  { codigo: 'H-34', nombre: 'ONE MILLION',               marca: 'Paco Rabanne',     anio: 2008, familia: 'Maderoso Frutal',       genero: 'Masculino' },
  { codigo: 'H-35', nombre: 'MYSLF (Y.S.L.)',            marca: 'Yves Saint Laurent',anio: 2023, familia: 'Amaderado Frutal',     genero: 'Masculino' },
  { codigo: 'H-36', nombre: 'INVICTUS',                  marca: 'Paco Rabanne',     anio: 2013, familia: 'Fougere Oriental',      genero: 'Masculino' },
  { codigo: 'H-37', nombre: 'ACQUA DI GIO ABSOLU',       marca: 'Giorgio Armani',   anio: 2018, familia: 'Maderoso Cítrico',      genero: 'Masculino' },
  { codigo: 'H-38', nombre: 'POLO RED',                  marca: 'Ralph Lauren',     anio: 2013, familia: 'Fougere Oriental',      genero: 'Masculino' },
  { codigo: 'H-39', nombre: 'GUCCI GUILTY',              marca: 'Gucci',            anio: 2011, familia: 'Oriental Frutal',       genero: 'Masculino' },
  { codigo: 'H-40', nombre: '212 VIP BLACK',             marca: 'Carolina Herrera', anio: 2017, familia: 'Fougere Oriental',      genero: 'Masculino' },
  { codigo: 'H-41', nombre: 'BLEU (CHANEL)',             marca: 'Chanel',           anio: 2010, familia: 'Maderoso Cítrico',      genero: 'Masculino' },
  { codigo: 'H-42', nombre: 'STRONGER WITH YOU INTENSELY', marca: 'Armani',         anio: 2019, familia: 'Oriental Maderoso',    genero: 'Masculino', nuevo: true },
  { codigo: 'H-43', nombre: 'BAD BOY',                   marca: 'Carolina Herrera', anio: 2018, familia: 'Oriental Especiado',    genero: 'Masculino' },
  { codigo: 'H-44', nombre: 'PHANTOM',                   marca: 'Paco Rabanne',     anio: 2021, familia: 'Fougere Aromático',     genero: 'Masculino' },
  { codigo: 'H-45', nombre: '212 VIP BLACK ELIXIR',      marca: 'CH',               anio: 2025, familia: 'Fougere Oriental',      genero: 'Masculino', nuevo: true },

  // ── FEMENINOS ────────────────────────────────────────────
  { codigo: 'F01', nombre: 'PALOMA PICASSO',             marca: 'Paloma Picasso',   anio: 1984, familia: 'Chypre Floral',         genero: 'Femenino' },
  { codigo: 'F02', nombre: 'POISON',                     marca: 'Christian Dior',   anio: 1985, familia: 'Floral Especiado',      genero: 'Femenino' },
  { codigo: 'F03', nombre: 'OSCAR DE LA RENTA',          marca: 'Oscar de la Renta',anio: 1976, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F04', nombre: 'ANGEL (T. MUGLER)',          marca: 'Thierry Mugler',   anio: 1992, familia: 'Floral Almizclado',     genero: 'Femenino' },
  { codigo: 'F05', nombre: 'CHANEL NO. 5',               marca: 'Chanel',           anio: 1921, familia: 'Floral Aldehídico',     genero: 'Femenino' },
  { codigo: 'F06', nombre: '212 VIP ROSÉ',               marca: 'Carolina Herrera', anio: 2014, familia: 'Chypre Frutal',         genero: 'Femenino' },
  { codigo: 'F07', nombre: 'RALPH',                      marca: 'Ralph Laurent',    anio: 2000, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F08', nombre: 'PARADOX (Prada)',            marca: 'Prada',            anio: 2022, familia: 'Oriental Floral',       genero: 'Femenino' },
  { codigo: 'F09', nombre: 'TRESOR',                     marca: 'Lancôme',          anio: 1993, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F10', nombre: 'COCO MADEMOISELLE',          marca: 'Chanel',           anio: 2002, familia: 'Chypre Floral',         genero: 'Femenino' },
  { codigo: 'F11', nombre: 'COCO CHANEL',                marca: 'Chanel',           anio: 1984, familia: 'Chypre Frutal',         genero: 'Femenino' },
  { codigo: 'F12', nombre: 'BLACK OPIUM',                marca: 'Yves Saint Laurent',anio: 2017, familia: 'Floral Oriental',      genero: 'Femenino' },
  { codigo: 'F13', nombre: '212 HEROES FOR HER',         marca: 'Carolina Herrera', anio: 2021, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F14', nombre: 'CH',                         marca: 'Carolina Herrera', anio: 2007, familia: 'Oriental Cítrico',      genero: 'Femenino' },
  { codigo: 'F15', nombre: 'LOLITA LEMPICKA',            marca: 'Lolita Lempicka',  anio: 1997, familia: 'Oriental Frutal',       genero: 'Femenino' },
  { codigo: 'F16', nombre: 'ANAÏS ANAÏS',                marca: 'Cacharel',         anio: 1978, familia: 'Floral Fresco',         genero: 'Femenino' },
  { codigo: 'F17', nombre: 'O DE LANCÔME',               marca: 'Lancôme',          anio: 1965, familia: 'Cítrico Chypre',        genero: 'Femenino' },
  { codigo: 'F18', nombre: 'CAROLINA HERRERA',           marca: 'Carolina Herrera', anio: 1978, familia: 'Floral',               genero: 'Femenino' },
  { codigo: 'F19', nombre: 'LA BOMBA',                   marca: 'CH',               anio: 2025, familia: 'Oriental Floral',       genero: 'Femenino', nuevo: true },
  { codigo: 'F20', nombre: 'ETERNITY',                   marca: 'Calvin Klein',     anio: 1988, familia: 'Floral',               genero: 'Femenino' },
  { codigo: 'F21', nombre: 'ORGANZA',                    marca: 'Givenchy',         anio: 1996, familia: 'Floral Especiado',      genero: 'Femenino' },
  { codigo: 'F22', nombre: 'WOMAN',                      marca: 'Ralph Laurent',    anio: 2017, familia: 'Floral Maderoso',       genero: 'Femenino' },
  { codigo: 'F23', nombre: 'MY WAY',                     marca: 'Giorgio Armani',   anio: 2020, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F24', nombre: 'BLOOM',                      marca: 'Gucci',            anio: 2017, familia: 'Floral Maderoso',       genero: 'Femenino', nuevo: true },
  { codigo: 'F25', nombre: 'BURBERRY HER',               marca: 'Burberry',         anio: 2018, familia: 'Floral Frutal Ambarado',genero: 'Femenino' },
  { codigo: 'F26', nombre: 'PARIS',                      marca: 'Yves Saint Laurent',anio: 1983, familia: 'Floral',              genero: 'Femenino' },
  { codigo: 'F27', nombre: 'BE DELICIOUS',               marca: 'Donna Karan',      anio: 2004, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F28', nombre: 'CK ONE',                     marca: 'Calvin Klein',     anio: 1994, familia: 'Cítrico Maderoso',      genero: 'Femenino' },
  { codigo: 'F29', nombre: '212 CAROLINA HERRERA',       marca: 'Carolina Herrera', anio: 1997, familia: 'Floral',               genero: 'Femenino' },
  { codigo: 'F30', nombre: 'DEVOTION (D&G)',             marca: 'Dolce & Gabbana',  anio: 2023, familia: 'Cítrico Gourmand',      genero: 'Femenino' },
  { codigo: 'F31', nombre: 'EDEN',                       marca: 'Cacharel',         anio: 1994, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F32', nombre: 'ESCAPE',                     marca: 'Calvin Klein',     anio: 1991, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F33', nombre: 'LA VIDA ES BELLA INTENSE',   marca: 'Lancôme',          anio: 2015, familia: 'Oriental Floral',       genero: 'Femenino' },
  { codigo: 'F34', nombre: 'LADY MILLION EMPIRE',        marca: 'Paco Rabanne',     anio: 2019, familia: 'Chypre Floral',         genero: 'Femenino' },
  { codigo: 'F35', nombre: 'FLOWER BY KENZO',            marca: 'Kenzo',            anio: 2000, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F36', nombre: 'TOMMY GIRL',                 marca: 'Tommy Hilfiger',   anio: 1996, familia: 'Floral Verde',          genero: 'Femenino' },
  { codigo: 'F37', nombre: 'XS BLACK WOMAN',             marca: 'Paco Rabanne',     anio: 2007, familia: 'Oriental Frutal',       genero: 'Femenino' },
  { codigo: 'F38', nombre: 'J\'ADORE',                   marca: 'Christian Dior',   anio: 1999, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F39', nombre: 'BOSS WOMAN',                 marca: 'Hugo Boss',        anio: 2000, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F40', nombre: 'AMOR AMOR',                  marca: 'Cacharel',         anio: 2003, familia: 'Oriental Frutal',       genero: 'Femenino' },
  { codigo: 'F41', nombre: 'CAN CAN',                    marca: 'Paris Hilton',     anio: 2007, familia: 'Oriental Frutal',       genero: 'Femenino' },
  { codigo: 'F42', nombre: 'SCANDAL',                    marca: 'Jean Paul Gaultier',anio: 2017, familia: 'Oriental Floral',      genero: 'Femenino', nuevo: true },
  { codigo: 'F43', nombre: 'GOOD GIRL',                  marca: 'Carolina Herrera', anio: 2016, familia: 'Oriental Floral',       genero: 'Femenino' },
  { codigo: 'F44', nombre: 'OLYMPEA',                    marca: 'Paco Rabanne',     anio: 2015, familia: 'Oriental Floral',       genero: 'Femenino' },
  { codigo: 'F45', nombre: 'HALLOWEEN',                  marca: 'Jesús Del Pozo',   anio: 1997, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F46', nombre: '212 SEXY',                   marca: 'Carolina Herrera', anio: 2004, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F47', nombre: 'LA VIDA ES BELLA ROSÉ',      marca: 'Lancôme',          anio: 2019, familia: 'Floral Chypre',         genero: 'Femenino' },
  { codigo: 'F48', nombre: 'DUENDE',                     marca: 'Jesús Del Pozo',   anio: 1996, familia: 'Floral Verde',          genero: 'Femenino' },
  { codigo: 'F49', nombre: 'NINA',                       marca: 'Nina Ricci',       anio: 2006, familia: 'Oriental Frutal',       genero: 'Femenino' },
  { codigo: 'F50', nombre: 'LIGHT BLUE',                 marca: 'Dolce & Gabbana',  anio: 2001, familia: 'Cítrico Maderoso',      genero: 'Femenino' },
  { codigo: 'F51', nombre: 'SÍ',                         marca: 'Armani',           anio: 2013, familia: 'Chypre Frutal',         genero: 'Femenino' },
  { codigo: 'F52', nombre: 'ULTRAVIOLET',                marca: 'Paco Rabanne',     anio: 1999, familia: 'Floral Verde',          genero: 'Femenino' },
  { codigo: 'F53', nombre: 'EUPHORIA',                   marca: 'Calvin Klein',     anio: 2005, familia: 'Oriental Maderoso',     genero: 'Femenino' },
  { codigo: 'F54', nombre: 'LADY MILLION',               marca: 'Paco Rabanne',     anio: 2010, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F55', nombre: '212 VIP',                    marca: 'Carolina Herrera', anio: 2010, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F56', nombre: 'MISS DIOR ROSE',             marca: 'Christian Dior',   anio: 2020, familia: 'Chypre Floral',         genero: 'Femenino' },
  { codigo: 'F57', nombre: 'LA VIDA ES BELLA',           marca: 'Lancôme',          anio: 2012, familia: 'Chypre Frutal',         genero: 'Femenino' },
  { codigo: 'F58', nombre: 'LIBRE (Y.S.L.)',             marca: 'Yves Saint Laurent',anio: 2019, familia: 'Maderoso Cítrico',     genero: 'Femenino' },
  { codigo: 'F59', nombre: 'IDOLE',                      marca: 'Lancôme',          anio: 2019, familia: 'Chypre Floral',         genero: 'Femenino' },
  { codigo: 'F60', nombre: 'ACQUA DI GIOIA',             marca: 'Armani',           anio: 2010, familia: 'Floral Verde',          genero: 'Femenino' },
  { codigo: 'F61', nombre: 'LA VIDA ES BELLA L\'ELIXIR', marca: 'Lancôme',          anio: 2024, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F62', nombre: 'DOLCE',                      marca: 'Dolce & Gabbana',  anio: 2014, familia: 'Floral Frutal',         genero: 'Femenino' },
  { codigo: 'F63', nombre: 'LIVE IRRESISTIBLE',          marca: 'Givenchy',         anio: 2015, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F64', nombre: 'LA NUIT TRESOR',             marca: 'Lancôme',          anio: 2015, familia: 'Floral Oriental',       genero: 'Femenino' },
  { codigo: 'F65', nombre: 'FAME',                       marca: 'Paco Rabanne',     anio: 2022, familia: 'Floral Maderoso',       genero: 'Femenino' },
  { codigo: 'F66', nombre: 'VERY GOOD GIRL',             marca: 'Carolina Herrera', anio: 2021, familia: 'Floral Frutal',         genero: 'Femenino' },
];

@Component({
  selector: 'app-buscar-perfume',
  templateUrl: './buscar-perfume.component.html',
  styleUrls: ['./buscar-perfume.component.scss'],
})
export class BuscarPerfumeComponent {
  texto = '';
  elegido: CatalogoPerfume | null = null;

  readonly coleccion$: Observable<Perfume[]>;

  constructor(firestore: Firestore) {
    const q = query(collection(firestore, 'perfumes'), where('persona', '==', 'Katherine San Cristobal'));
    this.coleccion$ = collectionData(q) as Observable<Perfume[]>;
  }

  /** Busca por código (H22, h-22), nombre o marca. */
  get resultados(): CatalogoPerfume[] {
    const t = this.normalizar(this.texto);
    if (t.length < 2) return [];
    const codigo = this.normalizarCodigo(this.texto);
    const exacto = CATALOGO.filter(p => this.normalizarCodigo(p.codigo) === codigo);
    if (exacto.length > 0) return exacto;
    const palabras = t.split(' ');
    return CATALOGO
      .filter(p => { const en = this.normalizar(`${p.nombre} ${p.marca}`); return palabras.every(w => en.includes(w)); })
      .slice(0, 20);
  }

  /** El que se muestra en detalle: el elegido o el único resultado. */
  get detalle(): CatalogoPerfume | null {
    return this.elegido ?? (this.resultados.length === 1 ? this.resultados[0] : null);
  }

  enColeccion(lista: Perfume[], p: CatalogoPerfume): Perfume[] {
    return lista.filter(x => this.normalizar(x.nombre) === this.normalizar(p.nombre));
  }

  limpiar(): void {
    this.texto = '';
    this.elegido = null;
  }

  generoColor(p: CatalogoPerfume): string {
    return p.genero === 'Masculino' ? 'bg-blue-900/30 text-blue-300' : 'bg-pink-900/30 text-pink-300';
  }

  porCodigo(_: number, p: CatalogoPerfume): string {
    return p.codigo;
  }

  private normalizar(s: string): string {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  private normalizarCodigo(s: string): string {
    return s.toUpperCase().replace(/[-\s]/g, '').replace(/^([HF])0+/, '$1');
  }
}
