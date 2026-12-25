import { Tag } from '../models/tag';
import { Element } from '../models/element';

export class RootObject {
  description!: string;
  elements!: Element[];
  id!: string;
  line!: number;
  keyword!: string;
  name!: string;
  tags!: Tag[];
  uri!: string;
}