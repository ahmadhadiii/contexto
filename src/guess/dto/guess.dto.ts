import { IsArray, IsString } from 'class-validator';

export class GuessDto {
  @IsString()
  guess: string;

  @IsString()
  secretWord: string;

  @IsArray()
  @IsString({ each: true })
  previousGuesses: string[];
}
