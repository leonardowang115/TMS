/**
* 异常管理--》删除
* 描述：仅可在新建、三个驳回状态阶段操作；仅可异常发起人删除----即对应的insertUser字段用户;
* @param $
* @auth hss 20241024
*/
eventHandlers.abnormal_event_delete_before = function ($, event) {
    var header = event.data.header;
    var userName = $.userName;//当前登录用户
    var allStatus = ['New', 'CustomsReject', 'PurchaseReject', 'LogisticsReject'];
    logger.info("=====3333======"+allStatus.indexOf(header.status))
   //判断异常状态
   if(allStatus.indexOf(header.status) === -1){
      throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_delete_before.delete_status")
   }
   //判断当前用户是否与创建用户一致
   if(header.insert_user!=userName){
      throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_delete_before.delete_consistent")
   }
}