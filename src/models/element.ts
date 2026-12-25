import {Step} from '../models/step';
import {Tag} from '../models/tag';
export class Element {
  description!: string;
  id!: string;
  keyword!: string;
  line!: number;
  name!: string;
  steps!: Step[];
  tags!: Tag[];
  type!: string;
}