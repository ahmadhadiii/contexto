import { IsArray, IsOptional, IsString } from 'class-validator';

export class HintDto {
  @IsString()
  secretWord: string;

  @IsArray()
  @IsString({ each: true })
  previousGuesses: string[];

  @IsOptional()
  @IsString()
  category?: string;
}
