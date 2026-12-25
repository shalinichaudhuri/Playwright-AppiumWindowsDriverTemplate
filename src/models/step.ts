import {Result} from '../models/result';
import {Argument} from '../models/argument';
import {Match} from '../models/match';
import {Embedding} from '../models/embedding';

export class Step {
  keyword!: string;
  hidden!: boolean;
  result!: Result;
  arguments!: Argument[][];
  line!: number;
  name!: string;
  match!: Match;
  embeddings!: Embedding[];
}