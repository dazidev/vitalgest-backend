import { readSearch } from "../../infrastructure/helpers/list-search";
import { Request, Response, NextFunction } from "express";
import { DelegationsControllerInterface, ERROR_CODES } from "../../domain";
import { DelegationsService } from "../services/delegations.service";
import {
  CustomError,
  DelegationEntityDto,
  PaginationDto,
} from "../../application";
import { regularExp } from "../../infrastructure";

export class DelegationsController implements DelegationsControllerInterface {
  constructor(public readonly delegationsService: DelegationsService) {}

  // todo: Todo lo que termine en NOT_FOUND hay que cambiarle a un estado 404
  private handleError = (error: string) => {
    if (error === ERROR_CODES.UNKNOWN_ERROR)
      return CustomError.internalServer(error);
    if (error === ERROR_CODES.UNKNOWN_DB_ERROR)
      return CustomError.internalServer(error);
    if (error === ERROR_CODES.TOO_MANY_REQUESTS)
      return CustomError.tooManyRequests(error);
    return CustomError.from(error);
  };

  getStates(req: Request, res: Response, next: NextFunction): void {
    this.delegationsService
      .getStates(readSearch(req.query.search))
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  getMunicipalities(
    req: Request<{ stateId: string }>,
    res: Response,
    next: NextFunction,
  ): void {
    const { stateId } = req.params;
    const numberStateId = parseInt(stateId);
    if (!stateId) throw CustomError.badRequest(ERROR_CODES.MISSING_STATE_ID);
    if (typeof numberStateId !== "number" || numberStateId <= 0)
      throw CustomError.badRequest(ERROR_CODES.INVALID_STATE_ID);

    this.delegationsService
      .getMunicipalities(parseInt(stateId), readSearch(req.query.search))
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  createDelegation(req: Request, res: Response, next: NextFunction): void {
    const userId = req.user?.id;

    if (!userId) {
      next(CustomError.unauthorized(ERROR_CODES.INVALID_TOKEN_USER));
      return;
    }

    const [error, delegateEntityDto] = DelegationEntityDto.create({
      ...req.body,
    });

    if (error) throw CustomError.from(error);

    this.delegationsService
      .createDelegation(req.user!, delegateEntityDto!, userId)
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  editDelegation(req: Request, res: Response, next: NextFunction): void {
    const userId = req.user?.id;

    if (!userId) {
      next(CustomError.unauthorized(ERROR_CODES.INVALID_TOKEN_USER));
      return;
    }

    const [error, delegateEntityDto] = DelegationEntityDto.edit({
      ...req.body,
      ...req.params,
    });

    if (error) throw CustomError.from(error);

    this.delegationsService
      .editDelegation(req.user!, delegateEntityDto!, userId)
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  deleteDelegation(req: Request, res: Response, next: NextFunction): void {
    const userId = req.user?.id;

    if (!userId) {
      next(CustomError.unauthorized(ERROR_CODES.INVALID_TOKEN_USER));
      return;
    }

    const [error, delegateEntityDto] = DelegationEntityDto.delete({
      ...req.params,
    });

    if (error) throw CustomError.from(error);

    const { id } = delegateEntityDto!;

    this.delegationsService
      .deleteDelegation(req.user!, id!, userId)
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  getDelegations(req: Request, res: Response, next: NextFunction): void {
    const { limit, offset } = req.query;

    const [error, paginationDto] = PaginationDto.validate({
      limit,
      offset,
    });
    if (error) throw CustomError.from(error);

    this.delegationsService
      .getDelegations(req.user!, paginationDto!, readSearch(req.query.search))
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  getDelegation(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): void {
    const { id } = req.params;
    if (!id) throw CustomError.badRequest(ERROR_CODES.MISSING_DELEGATION_ID);
    if (!regularExp.uuid.test(id))
      throw CustomError.badRequest(ERROR_CODES.INVALID_DELEGATION_ID);

    this.delegationsService
      .getDelegation(req.user!, id)
      .then((response) => res.json(response))
      .catch((err) => next(this.handleError(err)));
  }

  getMembers(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): void {
    const { limit, offset, role } = req.query;
    const { id } = req.params;

    if (!id) throw CustomError.badRequest(ERROR_CODES.MISSING_DELEGATION_ID);
    if (!regularExp.uuid.test(id))
      throw CustomError.badRequest(ERROR_CODES.INVALID_DELEGATION_ID);

    const [error, paginationDto] = PaginationDto.validate({
      limit,
      offset,
      role,
    });
    if (error) throw CustomError.from(error);

    this.delegationsService
      .getMembers(req.user!, id, paginationDto!, readSearch(req.query.search))
      .then((user) => res.status(200).json(user))
      .catch((error) => next(this.handleError(error)));
  }
}
