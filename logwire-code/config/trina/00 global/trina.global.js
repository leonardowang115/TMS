var LoggerFactory = Java.type("org.slf4j.LoggerFactory")
var String = Java.type('java.lang.String')
var logger = LoggerFactory.getLogger("logwire.js")
var ApplicationException = Java.type("logwire.core.exceptions.ApplicationException")


// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
  if (typeof(obj) == "undefined") {
    return true
  }
  else if (obj == null) {
    return true
  }
  else {
    if (obj instanceof String && obj.trim().length() == 0) {
      return true
    }
    else {
      return false
    }
  }
}


//gmt_sysdate
var  _getGmtSysdate = function(){
  // var sql = "SELECT vpd.gmt_sysdate GMTSYSDATE FROM DUAL"
  // var list = $.getQueryService().getJdbcTemplate().queryForList(sql)
  // var gmtSysdate = list.get(0).get("GMTSYSDATE")
  // return gmtSysdate
  return '222'
}


/*是否包含空格*/
function _isIncSpace(ui){
  var valid=/\s/;
  return (valid.test(ui))
}
// 去除空格
function _trimStr(str){
  return str.replace(/(^\s*)|(\s*$)/g,"")
}
/*校验车牌号*/
function _isVehicleNumber(vehicleNumber) {
     /*var result = false;
     if (vehicleNumber.length == 7){
       var express = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领]{1}[A-Z]{1}[A-Z0-9]{4}[A-Z0-9挂港澳]{1}$/;
       result = express.test(vehicleNumber);
     }
     return result;*/
    return true
 }


 //手机号验证
 function _checkMobile(phone){
   var reg = /^1[3|4|5|6|7|8|9][0-9]\d{4,8}$/
   var map = common.hashMap()
   if(_isNullOrEmpty(phone)){
     map.put('flag',false)
     map.put('msg',"请输入手机号!")
   }else if(phone.length != 11){
     map.put('flag',false)
     map.put('msg',"手机号必须是11位!")
   }else if(!reg.test(phone)) {
     map.put('flag',false)
     map.put('msg',"手机号码格式有误,请重填!")
   }else{
     map.put('flag',true)
   }
   return map
 }


//from sam
 common.createDataset = function() {
     //构建java对象
     var ObjectArray = Java.type('java.lang.Object[]');
     //声明将一个结果集放入容器,arguments.length未容器长度
     var data = new ObjectArray(arguments.length)
     for (var i = 0; i < arguments.length; i++) {
         data[i] = arguments[i]
     }
     return data
 }




// 创建任务， 供otm统一解析时间类事件
var _createProcessControlRequest = function($,i_transaction_no){

  var nextvalSql = "select PROCESS_CONTROL_REQUEST_SEQ.nextval nextval from dual"
  var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
  var process_control_request_id = nextvalList.get(0).get("nextval")
  var topic_parameters = '-agentEvent TRINA.BS_EVENT_CREATED -user TRINA.ADMIN -trackingEvent ' + i_transaction_no

  // var processTimeSql = "select (vpd.gmt_sysdate + 1 /24 /60 )  processTime from dual"
  // var processTimeList = $.getQueryService().getJdbcTemplate().queryForList(processTimeSql)
  // var next_process_time = processTimeList.get(0).get("processTime")
    var next_process_time = $.now()
    // next_process_time = next_process_time.plusHours(-8)
    // next_process_time = next_process_time.plusSeconds(30)

  var processControlRequetData =  common.hashMap()
  processControlRequetData.put("process_control_request_id",process_control_request_id)
  processControlRequetData.put("topic_class_name",'glog.server.workflow.lifetime.tracking.CustomTrackingEventEvent')
  processControlRequetData.put("topic_parameters",topic_parameters)
  processControlRequetData.put("next_process_time",next_process_time)
  processControlRequetData.put("app_server_gid",'DEFAULT')
  processControlRequetData.put("is_transient",'N')
  processControlRequetData.put("domain_name",'TRINA')
  // processControlRequetData.put("insert_user",$.userFullName)
  processControlRequetData.put("insert_user",'DBA.ADMIN')
  processControlRequetData.put("insert_date",$.now())
  processControlRequetData.put("time_window_gid",'')
  processControlRequetData.put("num_of_cycles",'')
  processControlRequetData.put("cycle_duration",'')
  processControlRequetData.put("cycle_duration_base",'')
  processControlRequetData.put("cycle_duration_gid",'')


  $.queryService.insert("process_control_request",processControlRequetData)
   return true
}



//计划任务日志表
function _insertErrorLog($,actionName,targetId,errorMessage,ifThrow){
  logger.warn("actionName: {},targetId: {},errorMessage: {}",actionName,targetId,errorMessage)
  var errorRecord = common.hashMap(
    "actionname",actionName,
    "targetid",targetId,
    "message",errorMessage.toString().substring(0,2999),
    "run_date",$.now()
  )
  $.queryService.insert("lw_log_sched",errorRecord)
  if(ifThrow) throw new ApplicationException(errorMessage)
}


//尝试使用全选的审核 如果全选 返回true
function _oneKeyAduit2($,namespace,request,response,actionName,frontThrow){
  var query = $.query(namespace);
  var rows = request.body.selectedRows;
  var auxValues = request.body.aux
  var ctx = $.newTaskContext("_simpleAduit_task")
  var callback = _actionPackage[actionName].callback
  var selectedForm = request.body.selectedForm
  var result = common.hashMap()
  if (selectedForm) {
    result.put("goTask",true)
    $.task(ctx, [selectedForm,namespace,actionName,auxValues])
  }
  else {
    var target
    var modelName = $.queryService.getQuery(namespace).getModel()
    var pkColumn = $.queryService.getModel(modelName).getPrimaryKeyField().getName()
    var errorMessages = []
    rows.forEach(function(row) {
      target = row.get(pkColumn)
      try {
        callback($,row,auxValues)
      }
      catch (e) {
        _insertErrorLog($,actionName,target,common.throwable(e).toString(),frontThrow)
        errorMessages.push(common.throwable(e).toString())
      }
    })
    result.put("goTask",false)
    result.put("errorMessages",errorMessages)
  }
  return result
}

//后台处理action
tasks._simpleAduit_task = function ($, taskContext, args) {
  var selectedForm = args[0]
  var namespace = args[1]
  var actionName = args[2]
  var auxValues = args[3]
  var taskName = namespace+" "+actionName
  var callback = _actionPackage[actionName].callback
  var redissonClient = $.taskService.redissonClient;
  logger.debug("taskName: "+taskName+".lock")
  var lock = redissonClient.getLock(taskName+".lock");
  var lockOn = lock.tryLock(0, -1, java.util.concurrent.TimeUnit.SECONDS)
  logger.info("Start Task "+taskName)
  if (!lockOn) {
    _insertErrorLog($, taskName, "ALL", 'failed to get lock', true)
  }
  var target
  var modelName = $.queryService.getQuery(namespace).getModel()
  var pkColumn = $.queryService.getModel(modelName).getPrimaryKeyField().getName()
  _insertErrorLog($, taskName, "ALL", 'start', false)
  try {
    if (selectedForm) {
      $.queryService.selectWithQueryForm(namespace, selectedForm)//.eq("domain_name",$.userDomain)//.forUpdate()
      .execute(function(row){
        try {
          target = row.get(pkColumn)
          $.doInNewTransaction(function() {
            callback($,row,auxValues)
          })
        }
        catch (e) {
          _insertErrorLog($, taskName, target, common.throwable(e).toString(),false)
        }
      })
    }
  }
  catch (e) {
    _insertErrorLog($, taskName, target, common.throwable(e).toString(),false)
  }
  finally {
    _insertErrorLog($, taskName, "ALL", 'end', false)
    lock.unlock()
    logger.debug("unlocked")
  }
}


_actionPackage= {
  'log_confirm': {
    callback: function ($, row, auxValues) {
      return common.log_confirm_row($,row,auxValues)
    }
  },
  'fin_confirm': {
    callback: function ($, row, auxValues) {
      return common.fin_confirm_row($,row,auxValues)
    }
  }
}


//更新Edi进出站事件信息
var _EdiEventUpdate = function($,row,update_column,status_code,datetime){

    var record = $.queryService.select("shipment_teQuery_two")
      .eq("shipment_gid",row.shipment_gid)
      .find()
    common.getLogger("**********trina.global.js**********").info("=========record========" + record);
    if (_isNullOrEmpty(record)) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
    }

    //如shipment上时间为空则更新时间
    if  (_isNullOrEmpty(record.get(update_column))) {
      record.put(update_column,datetime)
      if (!($.queryService.update("shipment_teQuery_two",record,update_column))) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
      }
    }

    //插入运输事件
    var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
    var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
    var transaction_no = nextvalList.get(0).get("nextval")
    var ie_data = common.hashMap()
    ie_data.put("i_transaction_no", transaction_no)
    ie_data.put("domain_name", 'TRINA')
    ie_data.put("shipment_gid",row.shipment_gid )
    ie_data.put("status_code_gid", status_code)
    ie_data.put("eventdate", datetime)
    ie_data.put("insert_user", $.userFullName)
    ie_data.put("insert_date", $.now())
    ie_data.put("event_received_date", $.now())
    $.queryService.insert("ie_shipmentstatus",ie_data)

    if   (!(_createProcessControlRequest($,transaction_no)))  {
      throw ('Failed to insert ProcessControlRequest')
    }

    //处理关联shipment时间的同步,仅更新时间， 不插入ie_shipmentstatus
    if (row.attribute_number4 == '3'){
      var shipment_refnum = $.queryService.select("shipment_refnum")
        .eq("shipment_gid",row.shipment_gid)
        .eq("shipment_refnum_qual_gid",'TRINA.BS_NO_VES')
        .find()

        var shipment_gid = null;
        if (shipment_refnum == null ) {
          var sql = "select bs.shipment_gid from shipment bs where bs.shipment_gid in (select shipment_gid from order_movement where order_release_gid = (select order_release_gid from order_movement where shipment_gid = '"+ row.shipment_gid +"')) and bs.attribute_number4 = '2'"
          common.getLogger("**********trina.global.js**********").info("=========sql========" + sql);
          var list = $.queryService.jdbcTemplate.queryForList(sql)
          if (list.length > 0) {
            shipment_gid = list[0].shipment_gid;
          }
        }else {
          shipment_gid = shipment_refnum.shipment_refnum_value;
        }

        if (!(_isNullOrEmpty(shipment_gid))) {
          var record_ref = $.queryService.select("shipment")
            .eq("shipment_gid",shipment_gid)
            .find()

          if (!(_isNullOrEmpty(record_ref))){
            if  (_isNullOrEmpty(record_ref.get(update_column))) {
              record_ref.put(update_column,datetime)
              if (!($.queryService.update("shipment",record_ref,update_column))) {
                  throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
              }
            }
          }
        }
    }

}
