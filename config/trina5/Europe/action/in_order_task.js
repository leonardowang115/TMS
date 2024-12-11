// 计划任务
tasks.cn_shipment_gen_eu_order = function ($, taskContext) {
    var lockService = $.getLockService();
    var lock = lockService.getLock(taskContext.handlerName + ".lock");
    var lockOn = lock.tryLock(1800, java.util.concurrent.TimeUnit.SECONDS);
    if (!lockOn) {
        throw "任务执行中,请等待任务执行完成！";
    }
    try {

    } catch (e) {
        throw e;
    } finally {
        lock.unlock();
    }
};